import { Worker } from 'bullmq';
import axios from 'axios';
import { envConfig } from '../../config/env.js';
import { workerLogger } from '../../utils/logger.js';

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

export const aiProcessorWorker = new Worker(
  'resume-screening',
  async (job) => {
    const { applicationId, tenantId, tenantDbName, jobId, resumeBlobUrl, jobDescription, matchThreshold, callbackUrl } = job.data;
    screenLog.info({ applicationId, jobId, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline');
    await axios.post(`${envConfig.AI_PIPELINE_URL}/screen`, {
      applicationId,
      tenantId,
      tenantDbName,
      jobId,
      resumeBlobUrl,
      jobDescription,
      matchThreshold,
      callbackUrl,
      stage: 1,
    }, { timeout: 30_000 }); // 30s timeout — AI pipeline must respond within this window
    screenLog.info({ applicationId, job_id: job.id }, 'Dispatched successfully');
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
    const nonSensitiveData = d.nonSensitiveData ?? d.non_sensitive_data;
    const formData = d.formData ?? d.form_responses;
    const jobDescription = d.jobDescription ?? d.job_description;
    const jobDetails = d.jobDetails ?? d.job_details;
    const transcript = d.transcript;
    const callbackUrl = d.callbackUrl ?? d.callback_url;

    analysisLog.info({ processingUuid, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline');
    await axios.post(`${envConfig.AI_PIPELINE_URL}/analyze`, {
      processingUuid,
      tenantId,
      tenantDbName,
      jobId,
      audioBlobUrl,
      nonSensitiveData,
      formData,
      jobDescription,
      jobDetails,
      transcript,
      callbackUrl,
      stage: 2,
    }, { timeout: 60_000 }); // 60s — Stage 2 includes audio transcription + 6 LangGraph agents
    analysisLog.info({ processingUuid, job_id: job.id }, 'Dispatched successfully');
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
