import { Knex } from 'knex';
import { Application, ApplicationInput } from './applications.types.js';

export async function submitApplicationService(
  db: Knex, 
  candidateId: string, 
  jobId: string, 
  resumeBlobUrl: string | null, 
  status: string = 'submitted',
  applicationData: Partial<import('./applications.types.js').ApplicationFormData> = {}
): Promise<Application> {
  const [application] = await db('applications')
    .insert({
      candidate_id: candidateId,
      job_id: jobId,
      status: status,
      resume_blob_url: resumeBlobUrl,
      ...applicationData
    })
    .returning('*');
  return application;
}

export async function listApplicationsService(db: Knex, page: number = 1, limit: number = 20): Promise<{ data: any[]; total: number; page: number; limit: number }> {
  const offset = (page - 1) * limit;

  // Count using the same join to get accurate per-tenant total
  const [{ count }] = await db('applications')
    .join('candidates', 'applications.candidate_id', 'candidates.id')
    .join('jobs', 'applications.job_id', 'jobs.id')
    .count('applications.id as count');
  const total = Number(count);

  const data = await db('applications')
    .join('candidates', 'applications.candidate_id', 'candidates.id')
    .join('jobs', 'applications.job_id', 'jobs.id')
    .select(
      'applications.id',
      'applications.status',
      'applications.stage',
      'applications.stage1_score',
      'applications.submitted_at',
      'applications.updated_at',
      'candidates.id as candidate_id',
      'candidates.name as candidate_name',
      'candidates.email as candidate_email',
      'jobs.id as job_id',
      'jobs.title as job_title'
    )
    .orderBy('applications.submitted_at', 'desc')
    .limit(limit)
    .offset(offset);

  return { data, total, page, limit };
}

export async function getApplicationService(db: Knex, id: string): Promise<any> {
  const application = await db('applications').where({ id }).first();
  if (!application) return null;

  const candidate = await db('candidates').where({ id: application.candidate_id }).first();
  const job = await db('jobs').where({ id: application.job_id }).first();
  const report = await db('ai_reports').where({ application_id: id }).first();

  let agentResults: any[] = [];
  if (report) {
    agentResults = await db('ai_agent_results').where({ report_id: report.id });
  }

  return {
    ...application,
    candidate,
    job,
    ai_report: report ? { ...report, agent_results: agentResults } : null,
  };
}

export async function submitAudioService(db: Knex, id: string, audioBlobUrl: string | null, formResponses: any): Promise<void> {
  await db('applications')
    .where({ id })
    .update({
      audio_blob_url: audioBlobUrl,
      form_data: formResponses,
      status: 'processing',
      updated_at: db.fn.now()
    });
}
