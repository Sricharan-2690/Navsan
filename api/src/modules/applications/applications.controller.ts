import { safeJsonParse } from '../../utils/json.js';
import { FastifyRequest, FastifyReply } from 'fastify';
import {
  submitApplicationService, listApplicationsService,
  getApplicationService, submitAudioService
} from './applications.service.js';
import { formatJobResponse } from '../jobs/jobs.service.js';
import {
  uploadBlob,
  signBlobUrlsForClient,
  downloadResumeBlob,
  resumeErrorPayload,
} from '../../utils/blobStorage.js';
import { createCandidateService } from '../candidate/candidate.service.js';
import { resumeScreenQueue, fullAnalysisQueue } from '../../queue/bullmq.js';
import { generateAndStoreOTP, verifyOTP, saveMaskedId, generateProcessingUuid, getApplicationByStage2Token, invalidateStage2Token } from '../../utils/redisUtils.js';
import jwt from 'jsonwebtoken';
import { envConfig } from '../../config/env.js';
import { sendEmailQueue } from '../../queue/bullmq.js';

import { verifyRecaptcha } from '../../utils/recaptcha.js';
import { performRecruiterAction, RecruiterActionError } from '../recruiter/recruiter.service.js';

/** Dev/testing: force a fixed Stage 2 transcript for specific application IDs only. */
const HARDCODE_STAGE2_TRANSCRIPT_APPLICATION_IDS = new Set<string>([
  'aaab1401-a8e8-4c6b-8a51-df3071a5ff27',
]);

function buildHardcodedStage2Transcript() {
  return {
    questions: [
      {
        qid: 'q-uuid-1',
        question:
          'Explain the difference between controlled and uncontrolled components in React. When would you use each?',
        difficulty: 'Intermediate',
        answer:
          'Yeah, so controlled and uncontrolled components in React are mainly about how form data is managed. In a controlled component, React state controls the input value. So, like, if I type in an input box, the value comes from state and updates through onChange. That helps with validation, instant UI updates, and handling forms properly. Uh, uncontrolled components are different because the DOM keeps the value internally, and we usually use refs to read it when needed. I mostly prefer controlled components in real projects because they are easier to manage and debug. But for something simple, like a file input or a quick basic form, uncontrolled components can also be fine.',
      },
      {
        qid: 'q-uuid-6',
        question:
          'What is the JavaScript event loop, and how do Promises and async/await interact with the call stack and task queue?',
        difficulty: 'Advanced',
        answer:
          'Okay, so the JavaScript event loop is what allows JavaScript to handle async operations even though it is single-threaded. The call stack handles normal synchronous code first. When something like setTimeout or an API call happens, it goes outside the stack and comes back later through queues. Promises and async await use the microtask queue, which has higher priority than the normal task queue. So once the stack is empty, microtasks run first, then macrotasks like setTimeout. For example, Promise.then usually runs before setTimeout zero. Uh, async await is built on Promises, so after await resolves, execution continues through the microtask queue.',
      },
      {
        qid: 'q-uuid-12',
        question:
          'How would you build a responsive layout using CSS Flexbox? Explain the key properties you would use.',
        difficulty: 'Intermediate',
        answer:
          'Yeah, if I build a responsive layout using Flexbox, I first set display flex on the parent container. Then I choose flex-direction, like row for desktop or column for mobile. For spacing, I use justify-content, maybe space-between or center, and align-items for vertical alignment. If items need to move to the next line on smaller screens, I use flex-wrap wrap. Then with media queries, or Tailwind responsive classes, I can switch layouts depending on screen size. Like cards can stack on mobile and become horizontal on desktop. So yeah, Flexbox is really useful for responsive one-dimensional layouts.',
      },
      {
        qid: 'q-uuid-17',
        question:
          'Explain the difference between `git merge` and `git rebase`. When would you prefer one over the other?',
        difficulty: 'Basic',
        answer:
          'So, git merge and git rebase both combine branches, but in different ways. Merge creates a merge commit and keeps the full branch history, which is useful in team projects because it is clear what happened. Rebase moves your commits on top of another branch, giving a cleaner and linear history. I usually use rebase on my own feature branch before creating a pull request, just to sync with main. But I avoid rebasing shared branches because it rewrites history and can create confusion. Uh, merge is safer for collaboration, while rebase is cleaner if used carefully.',
      },
      {
        qid: 'q-uuid-19',
        question:
          'How would you fetch data from a REST API in a React component and handle loading and error states?',
        difficulty: 'Basic',
        answer:
          'Yeah, in React I would usually fetch data inside useEffect when the component loads. First, I create state variables for data, loading, and error. Loading starts as true. Then inside useEffect, I call the API using fetch or axios. If it succeeds, I store the response in state. If it fails, I catch the error and set an error message. After that, I set loading to false. In the UI, while loading I show a spinner or loading text. If there is an error, I show the message. Otherwise, I render the data. Uh, that gives users proper feedback.',
      },
    ],
  };
}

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
          parsedFormData = safeJsonParse(part.value as string, {});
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

  // Divide parsedFormData into candidate vs application early for validation if needed
  // (Moving job fetch up to validate skills)
  const job = await db('jobs').where({ id: job_id }).first();
  if (!job) return reply.status(404).send({ error: 'Job not found' });
  if (job.status !== 'active') {
    return reply.status(410).send({
      error: 'This role is no longer accepting applications.',
      job_status: job.status,
    });
  }

  // --- Mandatory Skill Assessment Validation ---
  const formattedJob = await formatJobResponse(db, job);
  const coreSkills = Array.isArray(formattedJob.core_skills)
    ? formattedJob.core_skills
    : [];

  if (Array.isArray(coreSkills) && coreSkills.length > 0) {
    const candidateSkills = parsedFormData.skills || [];
    const missingSkills: string[] = [];

    for (const requiredSkill of coreSkills) {
      const found = candidateSkills.find((s: any) =>
        s.skill_name?.toLowerCase() === requiredSkill.toLowerCase() &&
        s.proficiency_level &&
        s.proficiency_level.trim() !== ''
      );
      if (!found) {
        missingSkills.push(requiredSkill);
      }
    }

    if (missingSkills.length > 0) {
      return reply.status(400).send({
        error: 'Skill Self-Assessment is mandatory for all required skills',
        missing_skills: missingSkills,
        message: `Please provide proficiency levels for: ${missingSkills.join(', ')}`
      });
    }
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
    name, email, phone, consent_flag: true
  };

  const applicationParams: any = {
    form_data: {
      preferred_name: parsedFormData.preferred_name,
      current_city: parsedFormData.current_city,
      relocation_status: parsedFormData.relocation_status,
      linkedin_url: parsedFormData.linkedin_url,
      portfolio_url: parsedFormData.portfolio_url,
      gender_identity: parsedFormData.gender_identity,
      disability_status: parsedFormData.disability_status,
      veteran_status: parsedFormData.veteran_status,
      future_opportunities_consent: parsedFormData.future_opportunities_consent ?? false,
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
    }
  };

  // 2. Create Candidate
  const candidate = await createCandidateService(db, candidateParams);

  // 3. Create Application (initialized as 'screening' as per LLD)
  const application = await submitApplicationService(db, candidate.id, job_id, resumeBlobUrl, 'screening', applicationParams);

  // 5. Push Queue — include job_description so AI can score candidate
  if (resumeScreenQueue) {
    await resumeScreenQueue.add('analyze-resume', {
      application_id: application.id,
      resume_blob_url: resumeBlobUrl,
      job_id,
      job_details: formattedJob, // Pass full job details for Stage 1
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

  const applicationData = await getApplicationService(db, applicationId);
  if (!applicationData) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: applicationData.application.candidate_id }).first();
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
      application_id: applicationData.application.id,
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
      application_id: applicationData.application.id,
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

  const page = Math.max(1, parseInt(request.query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(request.query.limit || '20', 10)));

  const result = await listApplicationsService(db, page, limit);
  return reply.send(result);
}

export async function getApplicationResumeController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const application = await db('applications').where({ id: request.params.id }).first();
  if (!application) {
    return reply.status(404).send({ error: 'Application not found', code: 'APPLICATION_NOT_FOUND' });
  }

  const result = await downloadResumeBlob(application.resume_blob_url);
  if (!result.ok) {
    const payload = resumeErrorPayload(result);
    return reply.status(payload.statusCode).send({ error: payload.error, code: payload.code });
  }

  const safeName = (application.id as string).replace(/[^a-zA-Z0-9-]/g, '');
  return reply
    .header('Content-Type', result.contentType)
    .header('Content-Disposition', `inline; filename="resume-${safeName}.pdf"`)
    .send(result.buffer);
}

export async function getApplicationController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const appDetail = await getApplicationService(db, request.params.id);
  if (!appDetail) return reply.status(404).send({ error: 'Application not found' });

  // DB stores bare blob URLs; attach read SAS for recruiter UI (requires API storage keys).
  if (appDetail.application) {
    appDetail.application = signBlobUrlsForClient(appDetail.application, 60);
  }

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

  // 1. Resolve application row + candidate (avoid heavy getApplicationService here)
  const applicationRow = await db('applications').where({ id: session.application_id }).first();
  if (!applicationRow) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: applicationRow.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

  const allowAudiolessHardcodedTranscript =
    HARDCODE_STAGE2_TRANSCRIPT_APPLICATION_IDS.has(session.application_id);

  // 2. Process multipart (audio optional only for allowlisted application IDs)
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
        formResponses = safeJsonParse(part.value as string, {});
      } catch (e) { }
    }
  }

  if (!audioBuffer && !allowAudiolessHardcodedTranscript) {
    return reply.status(400).send({ error: 'Audio file missing' });
  }

  let audioBlobUrl: string | null = null;

  if (audioBuffer) {
    // Security: File validation (WebM/Opus native browser format preferred)
    const validAudioMimes = ['audio/webm', 'video/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp3'];
    if (!validAudioMimes.includes(audioMime)) {
      return reply.status(400).send({ error: 'Invalid audio format. Please use a supported browser format (WebM/Opus preferred).' });
    }
    if (audioBuffer.length > 10 * 1024 * 1024) {
      return reply.status(400).send({ error: 'Audio exceeds maximum size of 10MB' });
    }

    // LLD blob layout: {tenant_id}/applications/{application_id}/audio/{recording_id}.{ext}
    // Earlier code used {tenant_id}/{job_id}/audio/... — divergence from LLD that
    // would break the GDPR erasure plan ("delete by tenant/applications/<app_id>").
    const ext = audioMime.includes('webm') ? 'webm' : audioMime.includes('ogg') ? 'ogg' : 'mp3';
    const filename = `${session.application_id}_response.${ext}`;
    const path = `${request.tenant?.id}/applications/${session.application_id}/audio/${filename}`;
    audioBlobUrl = await uploadBlob(audioBuffer, path, audioMime);
  }

  const jobId = applicationRow.job_id;
  const job = await db('jobs').where({ id: jobId }).first();
  const jobDetails = job ? await formatJobResponse(db, job) : null;

  // Per LLD: parsed resume data lives in-memory during Stage 2 processing;
  // it isn't persisted in the API. The AI pipeline downloads the resume blob
  // and parses it again as part of the Stage 2 flow.
  const nonSensitiveData = null;

  const transcript = allowAudiolessHardcodedTranscript ? buildHardcodedStage2Transcript() : undefined;

  const processing_uuid = generateProcessingUuid();

  const stage2InterviewContext = {
    processing_uuid,
    job_id: jobId,
    job_details: jobDetails,
    job_description: job?.description ?? null,
    form_responses: formResponses,
    transcript: transcript ?? null,
    non_sensitive_data: nonSensitiveData,
    audio_blob_url: audioBlobUrl,
    hardcoded_transcript: allowAudiolessHardcodedTranscript,
  };

  await submitAudioService(db, session.application_id, audioBlobUrl, formResponses, stage2InterviewContext);

  // Invalidate Stage 2 token so it cannot be used again
  await invalidateStage2Token(request.params.token);

  // 4. PII Masking & Anonymized Queue Dispatch
  // Store PII mapping in Redis (1 hour TTL) — include tenant_db_name for callback resolution
  await saveMaskedId(processing_uuid, {
    application_id: applicationRow.id,
    candidate_id: candidate.id,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    tenant_db_name: request.tenant?.db_name, // Required by internal callback to pick correct tenant DB
  });

  if (fullAnalysisQueue) {
    // snake_case payload to match Stage 1's resume-screen producer; the worker
    // also accepts camelCase but we want one canonical convention.
    await fullAnalysisQueue.add('analyze-candidate', {
      processing_uuid,
      tenant_id: request.tenant?.id,
      tenant_db_name: request.tenant?.db_name,
      job_id: jobId,
      // Stage 2 needs the resume to populate the orchestrator's resume_text;
      // the AI pipeline downloads + parses it the same way Stage 1 does.
      resume_blob_url: applicationRow.resume_blob_url,
      audio_blob_url: audioBlobUrl,
      non_sensitive_data: nonSensitiveData,
      // AI Governance: Explicitly only passing formResponses, strictly excluding recruiter_notes 
      // to prevent PII and recruiter bias leakage.
      form_data: formResponses,
      job_description: job?.description ?? null,
      job_details: jobDetails,
      transcript,
      callback_url: `${process.env.BASE_URL || 'http://localhost:3000'}/v1/internal/callback`,
    });
  }

  request.log.info({
    step: 'audio_submitted',
    application_id: applicationRow.id,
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

  const applicationData = await getApplicationService(db, request.params.id);
  if (!applicationData) return reply.status(404).send({ error: 'Application not found' });

  const job = await db('jobs').where({ id: applicationData.application.job_id }).first();

  if (resumeScreenQueue) {
    await resumeScreenQueue.add('resume-screening', {
      application_id: applicationData.application.id,
      resume_blob_url: applicationData.application.resume_blob_url,
      job_id: applicationData.application.job_id,
      job_details: job ? await formatJobResponse(db, job) : null,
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

  const applicationData = await getApplicationService(db, request.params.id);
  if (!applicationData) return reply.status(404).send({ error: 'Application not found' });

  const candidate = await db('candidates').where({ id: applicationData.application.candidate_id }).first();
  if (!candidate) return reply.status(404).send({ error: 'Candidate not found' });

  const processing_uuid = generateProcessingUuid();
  await saveMaskedId(processing_uuid, {
    application_id: applicationData.application.id,
    candidate_id: candidate.id,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    tenant_db_name: request.tenant?.db_name,
  });

  const job = await db('jobs').where({ id: applicationData.application.job_id }).first();
  const jobDetails = job ? await formatJobResponse(db, job) : null;
  const transcript = applicationData.questions_and_transcript?.transcript || (HARDCODE_STAGE2_TRANSCRIPT_APPLICATION_IDS.has(applicationData.application.id)
    ? buildHardcodedStage2Transcript()
    : undefined);

  if (fullAnalysisQueue) {
    await fullAnalysisQueue.add('full-analysis', {
      processing_uuid,
      tenant_id: request.tenant?.id,
      tenant_db_name: request.tenant?.db_name,
      job_id: applicationData.application.job_id,
      audio_blob_url: applicationData.application.audio_blob_url,
      resume_blob_url: applicationData.application.resume_blob_url,
      // AI Governance: Explicitly only passing form_data, strictly excluding recruiter_notes 
      // from the LLM payload to prevent PII and recruiter bias leakage.
      form_data: applicationData.application.form_data || {},
      job_description: job?.description ?? null,
      job_details: jobDetails,
      transcript,
      non_sensitive_data: applicationData.stage1_output?.non_sensitive_data || null,
      callback_url: `${process.env.BASE_URL || 'http://localhost:3000'}/v1/internal/callback`,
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
    updated_at: appDetail.updated_at,
  });
}

export async function updateApplicationController(
  request: FastifyRequest<{ Params: { id: string }; Body: any }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  if (!db) return reply.status(400).send({ error: 'Tenant context missing' });

  const applicationId = request.params.id;
  const body = request.body as any;

  const appDetail = await db('applications').where({ id: applicationId }).first();
  if (!appDetail) return reply.status(404).send({ error: 'Application not found' });

  // 1. Update Application table (sanitize fields)
  if (body.application) {
    const rawApp = body.application;
    const appUpdate: any = {};
    // Note: 'recruiter_notes' is included here strictly for testing.
    // Production writes must use the dedicated secure endpoint: PATCH /v1/applications/:id/notes
    const validAppCols = ['status', 'resume_blob_url', 'audio_blob_url', 'form_data', 'stage2_interview_context', 'stage', 'stage1_score', 'stage1_diagnostics', 'recruiter_notes', 'is_active'];

    for (const col of validAppCols) {
      if (rawApp[col] !== undefined) {
        let value = rawApp[col];
        if (typeof value === 'object' && value !== null) {
          value = JSON.stringify(value);
        }
        appUpdate[col] = value;
      }
    }

    if (Object.keys(appUpdate).length > 0) {
      await db('applications').where({ id: applicationId }).update({ ...appUpdate, updated_at: db.fn.now() });
    }
  }

  // 2. Update Candidate table (sanitize fields)
  if (body.candidate && appDetail.candidate_id) {
    const rawCand = body.candidate;
    const candUpdate: any = {};
    const validCandidateCols = ['name', 'email', 'phone', 'consent_flag', 'consent_notice_version', 'is_flagged'];

    for (const col of validCandidateCols) {
      if (rawCand[col] !== undefined) candUpdate[col] = rawCand[col];
    }

    if (Object.keys(candUpdate).length > 0) {
      await db('candidates').where({ id: appDetail.candidate_id }).update({ ...candUpdate, updated_at: db.fn.now() });
    }

    // If any "extra" fields were in body.candidate, they should really be in form_data.
    // We handle the most common ones here if they leak in.
    const piiFields: any = {};
    if (rawCand.current_city !== undefined) piiFields.current_city = rawCand.current_city;
    if (rawCand.linkedin_url !== undefined) piiFields.linkedin_url = rawCand.linkedin_url;
    if (rawCand.portfolio_url !== undefined) piiFields.portfolio_url = rawCand.portfolio_url;

    if (Object.keys(piiFields).length > 0) {
      const existingFormData = safeJsonParse<any>(appDetail.form_data, {});
      await db('applications').where({ id: applicationId }).update({
        form_data: JSON.stringify({ ...existingFormData, ...piiFields }),
        updated_at: db.fn.now()
      });
    }
  }

  // 3. Update stage1_output
  // Per LLD Section 5.1, Stage 1 only persists applications.stage1_score.
  // The screening_result.score is already on applications; we update sensitive
  // candidate fields here when the AI returns them.
  if (body.stage1_output) {
    if (body.stage1_output.screening_result?.score !== undefined) {
      await db('applications')
        .where({ id: applicationId })
        .update({ stage1_score: body.stage1_output.screening_result.score, updated_at: db.fn.now() });
    }
    if (body.stage1_output.sensitive_data && appDetail.candidate_id) {
      const sens = body.stage1_output.sensitive_data;
      const piiUpdate: any = {};

      if (sens.location?.city !== undefined) piiUpdate.current_city = sens.location.city;
      if (sens.links?.linkedin !== undefined) piiUpdate.linkedin_url = sens.links.linkedin;
      if (sens.links?.portfolio !== undefined) piiUpdate.portfolio_url = sens.links.portfolio;

      if (Object.keys(piiUpdate).length > 0) {
        // According to LLD, these should be placed into application's form_data instead of candidate columns
        const existingApp = await db('applications').where({ id: applicationId }).first();
        const existingFormData = safeJsonParse<any>(existingApp.form_data, {});

        await db('applications').where({ id: applicationId }).update({
          form_data: JSON.stringify({ ...existingFormData, ...piiUpdate }),
          updated_at: db.fn.now()
        });
      }
    }
  }

  // 4. Update questions_and_transcript
  if (body.questions_and_transcript) {
    // Determine if the transcript is wrapped in another transcript object or direct
    const transcriptData = body.questions_and_transcript.transcript?.questions
      ? body.questions_and_transcript.transcript
      : body.questions_and_transcript;

    await db('applications').where({ id: applicationId }).update({
      stage2_interview_context: JSON.stringify({ transcript: transcriptData }),
      updated_at: db.fn.now()
    });
  }

  // 5. Update stage2_output
  if (body.stage2_output) {
    if (body.stage2_output.ai_reports) {
      const reportUpdate = { ...body.stage2_output.ai_reports };
      delete reportUpdate.id;
      delete reportUpdate.application_id;

      for (const key of Object.keys(reportUpdate)) {
        if (typeof reportUpdate[key] === 'object' && reportUpdate[key] !== null) {
          reportUpdate[key] = JSON.stringify(reportUpdate[key]);
        }
      }
      if (Object.keys(reportUpdate).length > 0) {
        await db('ai_reports').where({ application_id: applicationId }).update(reportUpdate);
      }
    }

    if (body.stage2_output.ai_agent_results && Array.isArray(body.stage2_output.ai_agent_results)) {
      for (const agent of body.stage2_output.ai_agent_results) {
        if (agent.id) {
          const agentUpdate = { ...agent };
          delete agentUpdate.id;
          delete agentUpdate.report_id;
          for (const key of Object.keys(agentUpdate)) {
            if (typeof agentUpdate[key] === 'object' && agentUpdate[key] !== null) {
              agentUpdate[key] = JSON.stringify(agentUpdate[key]);
            }
          }
          await db('ai_agent_results').where({ id: agent.id }).update(agentUpdate);
        }
      }
    }
  }

  // Fallback for flat structure (sanitize fields)
  if (!body.application && !body.candidate && !body.stage1_output && !body.questions_and_transcript && !body.stage2_output) {
    const rawData = body;
    const appUpdate: any = {};
    // Note: 'recruiter_notes' is included here strictly for testing.
    // Production writes must use the dedicated secure endpoint: PATCH /v1/applications/:id/notes
    const validAppCols = ['status', 'resume_blob_url', 'audio_blob_url', 'form_data', 'stage2_interview_context', 'stage', 'stage1_score', 'stage1_diagnostics', 'recruiter_notes', 'is_active'];

    for (const col of validAppCols) {
      if (rawData[col] !== undefined) {
        let value = rawData[col];
        if (typeof value === 'object' && value !== null) {
          value = JSON.stringify(value);
        }
        appUpdate[col] = value;
      }
    }

    if (Object.keys(appUpdate).length > 0) {
      try {
        await db('applications').where({ id: applicationId }).update({ ...appUpdate, updated_at: db.fn.now() });
      } catch (e) {
        request.log.error(e, 'Failed sanitized flat update');
      }
    }
  }

  // Fetch updated application using the service
  const { getApplicationService } = await import('./applications.service.js');
  const updatedData = await getApplicationService(db, applicationId);
  if (updatedData?.application) {
    updatedData.application = signBlobUrlsForClient(updatedData.application, 60);
  }

  return reply.send({ message: 'Application updated successfully', data: updatedData });
}

export async function escalateApplicationController(
  request: FastifyRequest<{ Params: { id: string }; Body: { target: string; note?: string } }>,
  reply: FastifyReply
) {
  const db = request.tenantDb;
  const user = request.user;

  if (!db) {
    return reply.status(400).send({ error: 'Tenant context missing' });
  }
  if (!user) {
    return reply.status(401).send({ error: 'Unauthorized' });
  }

  const { target, note } = request.body;

  if (!target || target.trim().length === 0) {
    return reply.status(400).send({ error: 'Escalation target is required' });
  }
  if (note && note.length > 1000) {
    return reply.status(400).send({ error: 'Escalation note cannot exceed 1000 characters' });
  }

  try {
    const actionRecord = await performRecruiterAction(
      db,
      request.params.id,
      user.id,
      {
        action: 'escalate_to_hm',
        reason: `Escalated to ${target}${note ? `: ${note}` : ''}`
      }
    );

    return reply.status(201).send(actionRecord);
  } catch (error: any) {
    if (error instanceof RecruiterActionError) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    if (error.message === 'Application not found') {
      return reply.status(404).send({ error: error.message });
    }
    request.log.error(error);
    return reply.status(500).send({ error: 'Failed to escalate application' });
  }
}
