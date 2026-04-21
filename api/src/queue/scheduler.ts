import { Worker } from 'bullmq';
import { envConfig } from '../config/env.js';
import { db } from '../db/knex.js';
import { getTenantDb } from '../db/getTenantDb.js';
import { schedulerQueue, sendEmailQueue } from './bullmq.js';
import { workerLogger } from '../utils/logger.js';

const connection = {
  host: envConfig.REDIS_HOST,
  port: envConfig.REDIS_PORT,
  enableOfflineQueue: false,
  maxRetriesPerRequest: null,
};

const schedulerLog = workerLogger('scheduler');

/**
 * Initialize Repeatable Job for the Scheduler
 */
export async function initScheduler() {
  await schedulerQueue.add(
    'daily-recruiter-check',
    {},
    {
      repeat: {
        pattern: '0 0 * * *', // Every day at midnight
      },
    }
  );
  schedulerLog.info({ cron: '0 0 * * *' }, 'Daily recruiter check scheduled');
}

/**
 * Worker to process the scheduler checks
 */
export const schedulerWorker = new Worker(
  'scheduler',
  async (job) => {
    if (job.name === 'daily-recruiter-check') {
      schedulerLog.info('Running daily recruiter engagement check');

      // 1. Fetch all active tenants
      const tenants = await db('tenants').where({ status: 'active' });

      for (const tenant of tenants) {
        try {
          const tenantDb = getTenantDb(tenant.db_name);
          const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

          // 2. Find recruiters who haven't logged in for > 24 hours
          const recruiters = await tenantDb('users')
            .whereIn('role', ['recruiter', 'admin'])
            .andWhere(function() {
              this.where('last_login', '<', yesterday).orWhereNull('last_login');
            });

          for (const recruiter of recruiters) {
            const [{ count }] = await tenantDb('applications')
              .where({ status: 'review_ready' })
              .count('id as count');

            const pendingCount = parseInt(count as string);

            if (pendingCount > 0) {
              await sendEmailQueue.add('recruiter-digest', {
                to: recruiter.email,
                template: 'digest-summary',
                subject: `You have ${pendingCount} candidates waiting for review`,
                pending_count: pendingCount,
                name: recruiter.name
              });
              schedulerLog.info(
                { tenant: tenant.subdomain, recruiter_email: recruiter.email, pending_count: pendingCount },
                'Digest email queued'
              );
            }
          }
        } catch (error) {
          schedulerLog.error({ tenant: tenant.subdomain, err: error }, 'Error processing tenant');
        }
      }
    }
  },
  { connection }
);

schedulerWorker.on('failed', (job, err) => {
  schedulerLog.error({ job_id: job?.id, job_name: job?.name, err: err.message }, 'Scheduler job failed');
});
