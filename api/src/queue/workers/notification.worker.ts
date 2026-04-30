import { Worker } from 'bullmq';
import { envConfig } from '../../config/env.js';
import { sendEmail, EmailPayload } from '../../utils/sendEmail.js';
import { workerLogger } from '../../utils/logger.js';

const connection = {
  host: envConfig.REDIS_HOST,
  port: envConfig.REDIS_PORT,
  enableOfflineQueue: false,
  maxRetriesPerRequest: null,
};

const notifyLog = workerLogger('notification');
notifyLog.info('Worker starting');

export const notificationWorker = new Worker(
  'send-email',
  async (job) => {
    const payload = job.data as EmailPayload;
    notifyLog.info({ to: payload.to, template: payload.template, job_id: job.id }, 'Sending email');
    await sendEmail(payload);
    notifyLog.info({ to: payload.to, template: payload.template }, 'Email sent successfully');
  },
  { connection, concurrency: 10 }
);

notificationWorker.on('failed', (job, err) => {
  notifyLog.error(
    { job_id: job?.id, to: (job?.data as any)?.to, template: (job?.data as any)?.template, attempt: job?.attemptsMade, err: err.message },
    'Email job failed'
  );
});
