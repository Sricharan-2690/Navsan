import { FastifyRequest, FastifyReply } from 'fastify';
import { 
  submitApplicationService, listApplicationsService, 
  getApplicationService, submitAudioService 
} from './applications.service.js';
import { formatJobResponse } from '../jobs/jobs.service.js';
import { uploadBlob } from '../../utils/blobStorage.js';
import { createCandidateService } from '../candidate/candidate.service.js';
import { resumeScreenQueue, fullAnalysisQueue } from '../../queue/bullmq.js';
import { generateAndStoreOTP, verifyOTP, saveMaskedId, generateProcessingUuid, getApplicationByStage2Token, invalidateStage2Token } from '../../utils/redisUtils.js';
import jwt from 'jsonwebtoken';
import { envConfig } from '../../config/env.js';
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
  let parsedFormData: Record<string, any> = {};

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
      if (part.fieldname === 'form_data') {
        try {
          parsedFormData = JSON.parse(part.value as string);
        } catch (e) {
          request.log.error('Failed to parse form_data JSON');
        }
      }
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

  // Divide parsedFormData into candidate vs application
  const candidateParams = {
    name, email, phone, consent_flag: true,
    preferred_name: parsedFormData.preferred_name,
    current_city: parsedFormData.current_city,
    relocation_status: parsedFormData.relocation_status,
    linkedin_url: parsedFormData.linkedin_url,
    portfolio_url: parsedFormData.portfolio_url,
    gender_identity: parsedFormData.gender_identity,
    disability_status: parsedFormData.disability_status,
    veteran_status: parsedFormData.veteran_status,
    future_opportunities_consent: parsedFormData.future_opportunities_consent ?? false
  };

  const applicationParams = {
    years_of_experience: parsedFormData.years_of_experience,
    current_role: parsedFormData.current_role,
    highest_qualification: parsedFormData.highest_qualification,
    notice_period: parsedFormData.notice_period,
    earliest_start_date: parsedFormData.earliest_start_date,
    expected_ctc: parsedFormData.expected_ctc,
    current_ctc: parsedFormData.current_ctc,
    work_auth_status: parsedFormData.work_auth_status,
    visa_sponsorship_needed: parsedFormData.visa_sponsorship_needed,
    has_relative: parsedFormData.has_relative,
    relative_details: parsedFormData.relative_details,
    has_non_compete: parsedFormData.has_non_compete,
    non_compete_details: parsedFormData.non_compete_details,
    other_conflict: parsedFormData.other_conflict,
    other_conflict_details: parsedFormData.other_conflict_details,
    data_processing_consent: parsedFormData.data_processing_consent ?? false,
    accuracy_declaration: parsedFormData.accuracy_declaration ?? false,
    privacy_notice_seen: parsedFormData.privacy_notice_seen ?? false,
    privacy_notice_seen_at: parsedFormData.privacy_notice_seen_at,
    skills: parsedFormData.skills
  };

  // 2. Create Candidate
  const candidate = await createCandidateService(db, candidateParams);

  // 3. Create Application (initialized as 'screening' as per LLD)
  const application = await submitApplicationService(db, candidate.id, job_id, resumeBlobUrl, 'screening', applicationParams);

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

export async function verifyStage2TokenController(request: FastifyRequest<{ Params: { token: string }; Body: { otp?: string } }>, reply: FastifyReply) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const applicationId = await getApplicationByStage2Token(request.params.token);
  if (!applicationId) return reply.status(401).send({ error: 'Invalid or expired Stage 2 link' });

  const application = await getApplicationService(db, applicationId);
  if (!application) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: application.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

  const { otp } = request.body || {};

  // Step 1: Send OTP
  if (!otp) {
    const generatedOtp = await generateAndStoreOTP(candidate.email);
    await sendEmailQueue.add('send-otp', {
      to: candidate.email,
      template: 'stage2-otp',
      subject: 'Your Talent Bridge Verification Code',
      otp: generatedOtp
    });

    request.log.info({
      step: 'otp_sent',
      application_id: application.id,
      tenant_id: request.tenant?.id,
    });

    return reply.send({ message: 'OTP sent successfully' });
  }

  // Step 2: Verify OTP
  const isOtpValid = await verifyOTP(candidate.email, otp);
  if (!isOtpValid) return reply.status(401).send({ error: 'Invalid or expired OTP' });

  // Generate Session JWT
  const session_token = jwt.sign(
    { 
      application_id: application.id, 
      stage2_token: request.params.token 
    },
    envConfig.CANDIDATE_SESSION_SECRET,
    { expiresIn: '1h' }
  );

  return reply.send({ message: 'OTP verified', session_token });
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
  request: FastifyRequest<{ Params: { token: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const session = (request as any).candidateSession;
  if (!session || session.stage2_token !== request.params.token) {
    return reply.status(401).send({ error: 'Invalid session for this token' });
  }

  // 1. Resolve Application and Candidate
  const application = await getApplicationService(db, session.application_id);
  if (!application) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: application.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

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
  const filename = `${session.application_id}_response.${ext}`;
  const path = `${request.tenant?.id}/${jobId}/audio/${filename}`;
  const audioBlobUrl = await uploadBlob(audioBuffer, path, audioMime);

  await submitAudioService(db, session.application_id, audioBlobUrl, formResponses);

  // Invalidate Stage 2 token so it cannot be used again
  await invalidateStage2Token(request.params.token);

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
      job_details: job ? formatJobResponse(job) : null,
      tenant_db_name: request.tenant?.db_name, // needed by worker for failure fallback
    });
  }

  // submitAudioService already sets status → 'processing'; no duplicate update needed

  request.log.info({
    step: 'audio_submitted',
    application_id: application.id,
    processing_uuid: processing_uuid,
    tenant_id: request.tenant?.id,
  });

  return reply.send({ message: 'Processing started', processing_uuid });
}

export async function triggerScreeningController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const application = await getApplicationService(db, request.params.id);
  if (!application) return reply.status(404).send({ error: 'Application not found' });

  const job = await db('jobs').where({ id: application.job_id }).first();

  if (resumeScreenQueue) {
    await resumeScreenQueue.add('resume-screening', {
      application_id: application.id,
      resume_blob_url: application.resume_blob_url,
      job_id: application.job_id,
      job_details: job ? formatJobResponse(job) : null,
      tenant_db_name: request.tenant?.db_name,
    });
  }

  return reply.send({ message: 'Analysis started' });
}

export async function triggerAnalysisController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const application = await getApplicationService(db, request.params.id);
  if (!application) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: application.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

  const processing_uuid = generateProcessingUuid();
  await saveMaskedId(processing_uuid, {
    application_id: application.id,
    candidate_id: candidate.id,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    tenant_db_name: request.tenant?.db_name,
  });

  const job = await db('jobs').where({ id: application.job_id }).first();

  if (fullAnalysisQueue) {
    await fullAnalysisQueue.add('full-analysis', {
      processing_uuid,
      audio_blob_url: application.audio_blob_url,
      resume_blob_url: application.resume_blob_url,
      form_responses: application.form_data || {},
      job_details: job ? formatJobResponse(job) : null
    });
  }

  return reply.send({ message: 'Analysis started' });
}

export async function getApplicationStatusController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const appDetail = await db('applications').where({ id: request.params.id }).first();
  if (!appDetail) return reply.status(404).send({ error: 'Application not found' });
  
  return reply.send({
    status: appDetail.status,
    stage: appDetail.stage,
    stage1_score: appDetail.stage1_score,
  });
}
