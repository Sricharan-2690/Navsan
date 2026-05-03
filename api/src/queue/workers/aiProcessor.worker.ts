import { Worker } from 'bullmq';
import axios from 'axios';
import { randomUUID } from 'node:crypto';
import { envConfig } from '../../config/env.js';
import { workerLogger } from '../../utils/logger.js';
import { generateReadSasForUrl } from '../../utils/blobStorage.js';

const connection = {
  host: envConfig.REDIS_HOST,
  port: envConfig.REDIS_PORT,
  enableOfflineQueue: false, // Fail fast if Redis is down
  maxRetriesPerRequest: null,
};

const screenLog = workerLogger('resume-screen');
const analysisLog = workerLogger('full-analysis');
const questionGenLog = workerLogger('generate-questions');

screenLog.info('Worker starting');

function listSection(label: string, values: unknown): string | null {
  if (!Array.isArray(values)) return null;
  const items = values.map((value) => String(value).trim()).filter(Boolean);
  return items.length > 0 ? `${label}:\n${items.map((item) => `- ${item}`).join('\n')}` : null;
}

function groupedListSection(label: string, values: unknown): string | null {
  if (!values || typeof values !== 'object') return null;

  const groups = Object.entries(values as Record<string, unknown>)
    .map(([group, raw]) => {
      if (!Array.isArray(raw)) return null;
      const items = raw.map((value) => String(value).trim()).filter(Boolean);
      return items.length > 0 ? `- ${group}: ${items.join(', ')}` : null;
    })
    .filter(Boolean);

  return groups.length > 0 ? `${label}:\n${groups.join('\n')}` : null;
}

function buildScreeningJobDescription(jobDetails: any, fallback: string): string {
  if (!jobDetails) return fallback || '';

  const sections = [
    jobDetails.title,
    jobDetails.description,
    jobDetails.requirements ? `Requirements:\n${jobDetails.requirements}` : null,
    listSection('Core skills', jobDetails.core_skills),
    groupedListSection('Nice to have', jobDetails.nice_to_have),
    groupedListSection('Red flags / disqualifiers', jobDetails.red_flags),
    jobDetails.candidate_expectation ? `Candidate expectation:\n${jobDetails.candidate_expectation}` : null,
  ];

  return sections.filter(Boolean).join('\n\n').trim();
}

export const aiProcessorWorker = new Worker(
  // Must match the queue name in bullmq.ts (resumeScreenQueue = 'resume-screen').
  'resume-screen',
  async (job) => {
    // The producer sends snake_case (see applications.controller submitApplication).
    // Accept camelCase too as a safety net in case anything else queues here.
    const d = job.data || {};
    const applicationId = d.application_id ?? d.applicationId;
    const tenantId = d.tenant_id ?? d.tenantId;
    const tenantDbName = d.tenant_db_name ?? d.tenantDbName;
    const jobId = d.job_id ?? d.jobId;
    const resumeBlobUrl = d.resume_blob_url ?? d.resumeBlobUrl;
    const jobDetails = d.job_details ?? d.jobDetails;
    const callbackUrl = d.callback_url ?? d.callbackUrl ?? `${process.env.BASE_URL || 'http://localhost:3000'}/v1/internal/callback`;

    // processing_uuid links the screen request to its async callback.
    const processingUuid = d.processing_uuid ?? d.processingUuid ?? randomUUID();

    // The AI pipeline expects a string job_description. Build it from
    // job_details so it has both description text and required skills.
    const jobDescription = buildScreeningJobDescription(
      jobDetails,
      d.job_description ?? d.jobDescription ?? '',
    );

    const matchThreshold = d.match_threshold ?? d.matchThreshold ?? jobDetails?.match_threshold ?? 60;

    // DB stores the bare blob URL — mint a fresh SAS per dispatch so retries
    // past the SAS lifetime still work.
    const signedBlobUrl = resumeBlobUrl ? generateReadSasForUrl(resumeBlobUrl) : resumeBlobUrl;

    screenLog.info({ applicationId, jobId, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline');
    // FastAPI/pydantic on the Python side expects snake_case.
    await axios.post(`${envConfig.AI_PIPELINE_URL}/api/v1/screen`, {
      processing_uuid: processingUuid,
      application_id: applicationId,
      tenant_id: tenantId,
      tenant_db_name: tenantDbName,
      job_id: jobId,
      resume_blob_url: signedBlobUrl,
      job_description: jobDescription,
      match_threshold: matchThreshold,
      callback_url: callbackUrl,
    }, { timeout: 30_000 });
    screenLog.info({ applicationId, bullmq_job_id: job.id }, 'Dispatched successfully');
  },
  {
    connection,
    concurrency: 5,
  }
);

export const fullAnalysisWorker = new Worker(
  'full-analysis',
  async (job) => {
    const d = job.data || {};
    const processingUuid = d.processingUuid ?? d.processing_uuid;
    const tenantId = d.tenantId ?? d.tenant_id;
    const tenantDbName = d.tenantDbName ?? d.tenant_db_name;
    const jobId = d.jobId ?? d.job_id;
    const audioBlobUrl = d.audioBlobUrl ?? d.audio_blob_url;
    const resumeBlobUrl = d.resumeBlobUrl ?? d.resume_blob_url;
    const nonSensitiveData = d.nonSensitiveData ?? d.non_sensitive_data;
    const formData = d.formData ?? d.form_responses ?? d.form_data;
    const jobDescription = d.jobDescription ?? d.job_description;
    const jobDetails = d.jobDetails ?? d.job_details;
    const transcript = d.transcript;
    const callbackUrl = d.callbackUrl ?? d.callback_url;

    // DB stores bare blob URLs — mint fresh SAS tokens per dispatch (same pattern
    // as the resume-screen worker) so retries past the SAS lifetime still work.
    const signedAudioUrl = audioBlobUrl ? generateReadSasForUrl(audioBlobUrl) : audioBlobUrl;
    const signedResumeUrl = resumeBlobUrl ? generateReadSasForUrl(resumeBlobUrl) : resumeBlobUrl;

    analysisLog.info({ processingUuid, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline');
    // Same snake_case convention as the screen worker — Python side won't accept camelCase.
    await axios.post(`${envConfig.AI_PIPELINE_URL}/api/v1/analyze`, {
      processing_uuid: processingUuid,
      tenant_id: tenantId,
      tenant_db_name: tenantDbName,
      job_id: jobId,
      audio_blob_url: signedAudioUrl,
      resume_blob_url: signedResumeUrl,
      non_sensitive_data: nonSensitiveData,
      form_data: formData,
      job_description: jobDescription,
      job_details: jobDetails,
      transcript,
      callback_url: callbackUrl,
    }, { timeout: 60_000 }); // bigger budget — Stage 2 also runs the LLM agents
    analysisLog.info({ processingUuid, bullmq_job_id: job.id }, 'Dispatched successfully');
  },
  { 
    connection,
    concurrency: 3,
  }
);

export const questionGeneratorWorker = new Worker(
  'generate-questions',
  async (job) => {
    const { job_id, tenant_id, tenant_db_name, job_details } = job.data;
    questionGenLog.info({ job_id, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline for question generation');
    
    const callback_url = `${process.env.BASE_URL || 'http://localhost:3000'}/v1/internal/questions-callback`;

    await axios.post(`${envConfig.AI_PIPELINE_URL}/v1/internal/generate-questions`, {
      job_id,
      tenant_id,
      tenant_db_name,
      job_details,
      callback_url,
    }, { timeout: 60_000 }); // 60s timeout
    
    questionGenLog.info({ job_id }, 'Dispatched successfully');
  },
  { 
    connection,
    concurrency: 2,
  }
);

import { getTenantDb } from '../../db/getTenantDb.js';
import { getMaskedId } from '../../utils/redisUtils.js';

aiProcessorWorker.on('failed', async (job, err) => {
  screenLog.warn({ job_id: job?.id, application_id: job?.data?.applicationId, attempt: job?.attemptsMade, err: err.message }, 'Job failed');
  
  if (job && job.attemptsMade === job.opts.attempts) {
    screenLog.error({ application_id: job.data.applicationId }, 'Terminal failure — marking screening_failed in DB');
    try {
      const tenantDb = getTenantDb(job.data.tenantDbName || 'talentbridge_master');
      await tenantDb('applications')
        .where({ id: job.data.applicationId })
        .update({ status: 'screening_failed' });
    } catch (e) {
      screenLog.error({ err: e }, 'Failed to mark screening_failed in DB');
    }
  }
});

fullAnalysisWorker.on('failed', async (job, err) => {
  const processingUuid = job?.data?.processingUuid ?? job?.data?.processing_uuid;
  analysisLog.warn({ job_id: job?.id, processing_uuid: processingUuid, attempt: job?.attemptsMade, err: err.message }, 'Job failed');
  
  if (job && job.attemptsMade === job.opts.attempts) {
    analysisLog.error({ processing_uuid: processingUuid }, 'Terminal failure — marking processing_failed in DB');
    try {
      const pii = await getMaskedId(processingUuid);
      if (pii) {
        const tenantDb = getTenantDb(pii.tenant_db_name || 'talentbridge_master');
        await tenantDb('applications')
          .where({ id: pii.application_id })
          .update({ status: 'processing_failed' });
      }
    } catch (e) {
      analysisLog.error({ err: e }, 'Failed to mark processing_failed in DB');
    }
  }
});

questionGeneratorWorker.on('failed', async (job, err) => {
  questionGenLog.warn({ job_id: job?.data?.job_id, attempt: job?.attemptsMade, err: err.message }, 'Job failed');
  
  if (job && job.attemptsMade === job.opts.attempts) {
    questionGenLog.error({ job_id: job.data.job_id }, 'Terminal failure in question generation');
    // Note: We don't mark anything in DB since the job itself doesn't have a status field like applications do.
  }
});
