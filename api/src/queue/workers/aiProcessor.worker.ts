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

screenLog.info('Worker starting');

export const aiProcessorWorker = new Worker(
  'resume-screen',
  async (job) => {
    const { application_id, resume_blob_url, job_id, job_details } = job.data;
    screenLog.info({ application_id, job_id, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline');
    await axios.post(`${envConfig.AI_PIPELINE_URL}/screen`, {
      application_id,
      resume_blob_url,
      job_id,
      job_details,
      stage: 1,
      tenant_db_name: job.data.tenant_db_name,
    }, { timeout: 30_000 }); // 30s timeout — AI pipeline must respond within this window
    screenLog.info({ application_id, job_id: job.id }, 'Dispatched successfully');
  },
  { 
    connection,
    concurrency: 5,
  }
);

export const fullAnalysisWorker = new Worker(
  'full-analysis',
  async (job) => {
    const { processing_uuid, audio_blob_url, resume_blob_url, form_responses, job_details } = job.data;
    analysisLog.info({ processing_uuid, attempt: job.attemptsMade + 1, total: job.opts.attempts }, 'Dispatching to AI pipeline');
    await axios.post(`${envConfig.AI_PIPELINE_URL}/analyze`, {
      processing_uuid,
      audio_blob_url,
      resume_blob_url,
      form_responses,
      job_details,
      stage: 2,
    }, { timeout: 60_000 }); // 60s — Stage 2 includes audio transcription + 6 LangGraph agents
    analysisLog.info({ processing_uuid, job_id: job.id }, 'Dispatched successfully');
  },
  { 
    connection,
    concurrency: 3,
  }
);

import { getTenantDb } from '../../db/getTenantDb.js';
import { getMaskedId } from '../../utils/redisUtils.js';

aiProcessorWorker.on('failed', async (job, err) => {
  screenLog.warn({ job_id: job?.id, application_id: job?.data?.application_id, attempt: job?.attemptsMade, err: err.message }, 'Job failed');
  
  if (job && job.attemptsMade === job.opts.attempts) {
    screenLog.error({ application_id: job.data.application_id }, 'Terminal failure — marking screening_failed in DB');
    try {
      const tenantDb = getTenantDb(job.data.tenant_db_name || 'talentbridge_master');
      await tenantDb('applications')
        .where({ id: job.data.application_id })
        .update({ status: 'screening_failed' });
    } catch (e) {
      screenLog.error({ err: e }, 'Failed to mark screening_failed in DB');
    }
  }
});

fullAnalysisWorker.on('failed', async (job, err) => {
  analysisLog.warn({ job_id: job?.id, processing_uuid: job?.data?.processing_uuid, attempt: job?.attemptsMade, err: err.message }, 'Job failed');
  
  if (job && job.attemptsMade === job.opts.attempts) {
    analysisLog.error({ processing_uuid: job.data.processing_uuid }, 'Terminal failure — marking processing_failed in DB');
    try {
      const pii = await getMaskedId(job.data.processing_uuid);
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
