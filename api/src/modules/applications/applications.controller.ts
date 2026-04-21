import { FastifyRequest, FastifyReply } from 'fastify';
import { 
  submitApplicationService, listApplicationsService, 
  getApplicationService, submitAudioService 
} from './applications.service.js';
import { formatJobResponse } from '../jobs/jobs.service.js';
import { uploadBlob } from '../../utils/blobStorage.js';
import { createCandidateService } from '../candidate/candidate.service.js';
import { resumeScreenQueue, fullAnalysisQueue } from '../../queue/bullmq.js';
import { generateAndStoreOTP, verifyOTP, saveMaskedId, generateProcessingUuid } from '../../utils/redisUtils.js';
import { sendEmailQueue } from '../../queue/bullmq.js';

import { verifyRecaptcha } from '../../utils/recaptcha.js';

export async function submitApplicationController(request: FastifyRequest, reply: FastifyReply) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  // Require multipart parsing
  const parts = request.parts();
  let name = '', email = '', phone = '', job_id = '', recaptcha_token = '';
  let resumeBuffer: Buffer | null = null;
  let resumeMime = '';

  for await (const part of parts) {
    if (part.type === 'file' && part.fieldname === 'resume') {
      resumeBuffer = await part.toBuffer();
      resumeMime = part.mimetype;
    } else if (part.type === 'field') {
      if (part.fieldname === 'name') name = part.value as string;
      if (part.fieldname === 'email') email = part.value as string;
      if (part.fieldname === 'phone') phone = part.value as string;
      if (part.fieldname === 'job_id') job_id = part.value as string;
      if (part.fieldname === 'recaptcha_token') recaptcha_token = part.value as string;
    }
  }

  if (!email || !name || !job_id || !resumeBuffer) {
    return reply.status(400).send({ error: 'Missing required fields or resume file' });
  }

  // Security: File validation
  if (resumeMime !== 'application/pdf') {
    return reply.status(400).send({ error: 'Only PDF resumes are accepted' });
  }
  if (resumeBuffer.length > 5 * 1024 * 1024) {
    return reply.status(400).send({ error: 'Resume exceeds maximum size of 5MB' });
  }

  // Idempotency: Prevent duplicate applications
  const existingCandidate = await db('candidates').where({ email }).first();
  if (existingCandidate) {
    const existingApp = await db('applications').where({ candidate_id: existingCandidate.id, job_id }).first();
    if (existingApp) {
      return reply.status(409).send({ error: 'You have already applied for this job' });
    }
  }

  // 1. Verify reCAPTCHA
  const isHuman = await verifyRecaptcha(recaptcha_token);
  if (!isHuman) {
    return reply.status(400).send({ error: 'Security verification failed (reCAPTCHA)' });
  }
  
  // 2. Upload Resume to structured path
  const filename = `${Date.now()}_resume.pdf`;
  const path = `${request.tenant?.id}/${job_id}/resume/${filename}`;
  const resumeBlobUrl = await uploadBlob(resumeBuffer, path, resumeMime);

  // 2. Create Candidate
  const candidate = await createCandidateService(db, { name, email, phone, consent_flag: true });

  // 3. Create Application (initialized as 'screening' as per LLD)
  const application = await submitApplicationService(db, candidate.id, job_id, resumeBlobUrl, 'screening');

  // 4. Fetch job description to enrich the AI payload
  const job = await db('jobs').where({ id: job_id }).first();

  // 5. Push Queue — include job_description so AI can score candidate
  if (resumeScreenQueue) {
    await resumeScreenQueue.add('analyze-resume', {
      application_id: application.id,
      resume_blob_url: resumeBlobUrl,
      job_id,
      job_details: job ? formatJobResponse(job) : null, // Pass full job details for Stage 1
      tenant_db_name: request.tenant?.db_name,
    });
  }

  request.log.info({
    step: 'application_submitted',
    application_id: application.id,
    candidate_id: candidate.id,
    job_id: job_id,
    tenant_id: request.tenant?.id,
  });

  return reply.status(201).send({ message: 'Application submitted', application_id: application.id });
}

export async function sendOTPController(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const application = await getApplicationService(db, request.params.id);
  if (!application) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: application.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

  const otp = await generateAndStoreOTP(candidate.email);

  await sendEmailQueue.add('send-otp', {
    to: candidate.email,
    template: 'stage2-otp',
    subject: 'Your Talent Bridge Verification Code',
    otp: otp // included in payload for worker templates
  });

  request.log.info({
    step: 'otp_sent',
    application_id: application.id,
    candidate_email_hash: Buffer.from(candidate.email).toString('base64'), // Pseudonymized for logs
    tenant_id: request.tenant?.id,
  });

  return reply.send({ message: 'OTP sent successfully' });
}

export async function listApplicationsController(
  request: FastifyRequest<{ Querystring: { page?: string; limit?: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const page  = Math.max(1, parseInt(request.query.page  || '1',  10));
  const limit = Math.min(100, Math.max(1, parseInt(request.query.limit || '20', 10)));

  const result = await listApplicationsService(db, page, limit);
  return reply.send(result);
}

export async function getApplicationController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const appDetail = await getApplicationService(db, request.params.id);
  if (!appDetail) return reply.status(404).send({ error: 'Application not found' });
  
  return reply.send(appDetail);
}

export async function submitAudioController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const { otp } = request.body as { otp: string };
  if (!otp) return reply.status(400).send({ error: 'OTP is required' });

  // 1. Resolve Application and Candidate
  const application = await getApplicationService(db, request.params.id);
  if (!application) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: application.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

  // 2. Verify OTP
  const isOtpValid = await verifyOTP(candidate.email, otp);
  if (!isOtpValid) return reply.status(401).send({ error: 'Invalid or expired OTP' });

  // 3. Process Files
  const parts = request.parts();
  let audioBuffer: Buffer | null = null;
  let audioMime = '';
  let formResponses: any = {};

  for await (const part of parts) {
    if (part.type === 'file' && part.fieldname === 'audio') {
      audioBuffer = await part.toBuffer();
      audioMime = part.mimetype;
    } else if (part.type === 'field' && part.fieldname === 'form_responses') {
      try {
        formResponses = JSON.parse(part.value as string);
      } catch(e) {}
    }
  }

  if (!audioBuffer) return reply.status(400).send({ error: 'Audio file missing' });

  // Security: File validation (WebM/Opus native browser format preferred)
  const validAudioMimes = ['audio/webm', 'video/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp3'];
  if (!validAudioMimes.includes(audioMime)) {
    return reply.status(400).send({ error: 'Invalid audio format. Please use a supported browser format (WebM/Opus preferred).' });
  }
  if (audioBuffer.length > 10 * 1024 * 1024) {
    return reply.status(400).send({ error: 'Audio exceeds maximum size of 10MB' });
  }

  const jobId = application.job_id;
  const ext = audioMime.includes('webm') ? 'webm' : audioMime.includes('ogg') ? 'ogg' : 'mp3';
  const filename = `${request.params.id}_response.${ext}`;
  const path = `${request.tenant?.id}/${jobId}/audio/${filename}`;
  const audioBlobUrl = await uploadBlob(audioBuffer, path, audioMime);

  await submitAudioService(db, request.params.id, audioBlobUrl, formResponses);

  // 4. PII Masking & Anonymized Queue Dispatch
  const processing_uuid = generateProcessingUuid();
  
  // Store PII mapping in Redis (1 hour TTL) — include tenant_db_name for callback resolution
  await saveMaskedId(processing_uuid, {
    application_id: application.id,
    candidate_id: candidate.id,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    tenant_db_name: request.tenant?.db_name, // Required by internal callback to pick correct tenant DB
  });

  const job = await db('jobs').where({ id: jobId }).first();

  if (fullAnalysisQueue) {
    await fullAnalysisQueue.add('analyze-audio', {
      processing_uuid,
      audio_blob_url: audioBlobUrl,
      resume_blob_url: application.resume_blob_url,
      form_responses: formResponses,
      job_details: job ? formatJobResponse(job) : null // Pass full job details for Stage 2 (6 agents)
    });
  }

  // 5. Update Status
  await db('applications')
    .where({ id: application.id })
    .update({ status: 'processing', updated_at: db.fn.now() });

  request.log.info({
    step: 'audio_submitted',
    application_id: application.id,
    processing_uuid: processing_uuid,
    tenant_id: request.tenant?.id,
  });

  return reply.send({ message: 'Processing started', processing_uuid });
}
