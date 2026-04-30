import { Queue, ConnectionOptions } from 'bullmq';
import { envConfig } from '../config/env.js';

const connection: ConnectionOptions = {
  host: envConfig.REDIS_HOST,
  port: envConfig.REDIS_PORT,
  enableOfflineQueue: false, // Don't buffer commands when Redis is down — fail fast
  maxRetriesPerRequest: null, // Required by BullMQ
  lazyConnect: false,
};

// Default job options — 3 retries with exponential backoff, auto-cleanup
const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: { count: 100 }, // Keep last 100 completed jobs in Redis
  removeOnFail: { count: 50 },      // Keep last 50 failed jobs for debugging
};

export const resumeScreenQueue = new Queue('resume-screen', { connection, defaultJobOptions });
export const fullAnalysisQueue  = new Queue('full-analysis',  { connection, defaultJobOptions });
export const sendEmailQueue     = new Queue('send-email',     { connection, defaultJobOptions });
export const schedulerQueue     = new Queue('scheduler',      { connection });
export const generateQuestionsQueue = new Queue('generate-questions', { connection, defaultJobOptions });

