import { Knex } from 'knex';
import {
  ACTION_TO_STATUS,
  ALLOWED_RECRUITER_TRANSITIONS,
  RecruiterAction,
  RecruiterActionInput,
  VALID_RECRUITER_ACTIONS,
} from './recruiter.types.js';
import { sendEmailQueue } from '../../queue/bullmq.js';
import { envConfig } from '../../config/env.js';

export class RecruiterActionError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400
  ) {
    super(message);
    this.name = 'RecruiterActionError';
  }
}

export async function performRecruiterAction(
  db: Knex,
  applicationId: string,
  userId: string,
  input: RecruiterActionInput
): Promise<RecruiterAction> {
  return await db.transaction(async (trx) => {
    // 1. Get current application status + candidate info
    const application = await trx('applications')
      .where({ id: applicationId })
      .select('status', 'candidate_id', 'job_id')
      .first();

    if (!application) {
      throw new Error('Application not found');
    }

    const previousStatus = application.status;
    if (!VALID_RECRUITER_ACTIONS.includes(input.action)) {
      throw new RecruiterActionError(`Unsupported recruiter action: ${input.action}`);
    }

    const allowedActions = ALLOWED_RECRUITER_TRANSITIONS[previousStatus] || [];
    if (!allowedActions.includes(input.action)) {
      throw new RecruiterActionError(
        `Cannot apply action "${input.action}" while application is "${previousStatus}"`
      );
    }

    const newStatus = ACTION_TO_STATUS[input.action];

    // 2. Log recruiter action (append-only audit trail)
    const [actionRecord] = await trx('recruiter_actions')
      .insert({
        application_id: applicationId,
        user_id: userId,
        action: input.action,
        reason: input.reason || null,
        previous_status: previousStatus,
        new_status: newStatus,
      })
      .returning('*');

    // 3. Update application status
    await trx('applications')
      .where({ id: applicationId })
      .update({
        status: newStatus,
        updated_at: trx.fn.now(),
      });

    // 4. Dispatch email to candidate (Phase 8 LLD requirement)
    // Implement an "undo window" by delaying the email and cancelling any pending opposite action
    const shouldEmail = ['shortlisted', 'rejected'].includes(input.action);
    if (shouldEmail) {
      const candidate = await trx('candidates').where({ id: application.candidate_id }).first();
      const job = await trx('jobs').where({ id: application.job_id }).first();

      if (candidate) {
        const jobId = `status-email-${applicationId}`;

        // Cancel any pending email for this application to support "Undo" behavior
        const existingJob = await sendEmailQueue.getJob(jobId);
        if (existingJob) {
          await existingJob.remove();
        }

        await sendEmailQueue.add(
          `notify-${input.action}`, 
          {
            to: candidate.email,
            template: input.action, // 'shortlisted' or 'rejected'
            subject: input.action === 'shortlisted'
              ? `🎊 Congratulations! You've been shortlisted`
              : `Update on your application`,
            data: {
              name: candidate.name,
              job_title: job?.title || 'the role',
            }
          },
          {
            jobId,
            delay: envConfig.EMAIL_CANCELLATION_DELAY_MS
          }
        );
      }
    }

    return actionRecord;
  });
}

export async function getDashboardMetricsService(db: Knex, jobId?: string): Promise<any> {
  const query = db('applications');
  if (jobId) query.where({ job_id: jobId });

  // 1. Total applications
  const [totalResult] = await query.clone().count('* as count');
  const total_applications = Number(totalResult?.count || 0);

  // 2. Pipeline Breakdown
  const pipelineResult = await query.clone().select('status').count('* as count').groupBy('status');
  const pipeline_breakdown: Record<string, number> = {};
  pipelineResult.forEach((row: any) => {
    pipeline_breakdown[row.status] = Number(row.count);
  });

  // Calculate generic conversion metrics
  const shortlisted = pipeline_breakdown['shortlisted'] || 0;
  const rejected = pipeline_breakdown['rejected'] || 0;
  const resolved_applications = shortlisted + rejected;
  const conversion_rate = resolved_applications > 0 ? (shortlisted / resolved_applications) * 100 : 0;

  // 3. AI Pipeline Average Score
  // We join ai_reports on applications using the provided query scope (if any)
  const aiScoreQuery = db('ai_reports')
    .join('applications', 'ai_reports.application_id', 'applications.id');
  if (jobId) aiScoreQuery.where('applications.job_id', jobId);

  const [aiScoreResult] = await aiScoreQuery.avg('overall_score as avg_score');
  const avg_ai_score = aiScoreResult?.avg_score ? Number(aiScoreResult.avg_score) : null;

  return {
    total_applications,
    pipeline_breakdown,
    metrics: {
      conversion_rate: Math.round(conversion_rate * 100) / 100, // round to 2 decimals
      avg_ai_score: avg_ai_score ? Math.round(avg_ai_score * 100) / 100 : null
    }
  };
}

export async function listScreeningResultsService(db: Knex, jobId?: string) {
  // Stage 1 score lives on applications.stage1_score per LLD Section 5.1.
  const query = db('applications')
    .join('candidates', 'applications.candidate_id', 'candidates.id')
    .join('jobs', 'applications.job_id', 'jobs.id')
    .whereNotNull('applications.stage1_score')
    .select(
      'applications.id as application_id',
      'applications.stage1_score as score',
      'applications.status',
      'applications.submitted_at as created_at',
      'candidates.name as candidate_name',
      'candidates.email as candidate_email',
      'jobs.title as job_title',
      'jobs.id as job_id',
    )
    .orderBy('applications.submitted_at', 'desc');

  if (jobId) {
    query.where('applications.job_id', jobId);
  }

  return await query;
}
