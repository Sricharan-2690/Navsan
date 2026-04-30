import { Knex } from 'knex';
import { Job, JobInput, JobUpdateInput, JobCandidate } from './jobs.types.js';

export async function createJobService(db: Knex, input: JobInput, userId: string): Promise<Job> {
  const payloadToInsert = { ...input, created_by: userId };
  
  if (typeof payloadToInsert.salary_range === 'object') payloadToInsert.salary_range = JSON.stringify(payloadToInsert.salary_range) as any;
  if (typeof payloadToInsert.core_skills === 'object') payloadToInsert.core_skills = JSON.stringify(payloadToInsert.core_skills) as any;
  if (typeof payloadToInsert.evaluation_criteria === 'object') payloadToInsert.evaluation_criteria = JSON.stringify(payloadToInsert.evaluation_criteria) as any;
  if (typeof payloadToInsert.red_flags === 'object') payloadToInsert.red_flags = JSON.stringify(payloadToInsert.red_flags) as any;
  if (typeof payloadToInsert.nice_to_have === 'object') payloadToInsert.nice_to_have = JSON.stringify(payloadToInsert.nice_to_have) as any;

  const [job] = await db('jobs')
    .insert(payloadToInsert)
    .returning('*');
  return job;
}

export async function listJobsService(db: Knex): Promise<Job[]> {
  // Lazy auto-close expired jobs before fetching the list
  await db('jobs')
    .where('status', 'active')
    .whereNotNull('closing_date')
    .where('closing_date', '<=', db.fn.now())
    .update({ status: 'closed', updated_at: db.fn.now() });

  return db('jobs')
    .leftJoin('applications', 'jobs.id', 'applications.job_id')
    .select(
      'jobs.*',
      db.raw('COUNT(applications.id)::int as applied_count'),
      db.raw(`COALESCE(SUM(CASE WHEN applications.status IN ('shortlisted', 'rejected', 'next_stage', 'selected') THEN 1 ELSE 0 END), 0)::int as evaluated_count`),
      db.raw(`COALESCE(SUM(CASE WHEN applications.status NOT IN ('shortlisted', 'rejected', 'next_stage', 'selected') THEN 1 ELSE 0 END), 0)::int as pending_candidates_count`)
    )
    .where('jobs.status', 'active')
    .groupBy('jobs.id')
    .orderBy('jobs.created_at', 'desc');
}

export async function getJobService(db: Knex, id: string): Promise<Job | undefined> {
  // Lazy auto-close this specific job if expired
  await db('jobs')
    .where({ id })
    .where('status', 'active')
    .whereNotNull('closing_date')
    .where('closing_date', '<=', db.fn.now())
    .update({ status: 'closed', updated_at: db.fn.now() });

  return db('jobs')
    .leftJoin('applications', 'jobs.id', 'applications.job_id')
    .select(
      'jobs.*',
      db.raw('COUNT(applications.id)::int as applied_count'),
      db.raw(`COALESCE(SUM(CASE WHEN applications.status IN ('shortlisted', 'rejected', 'next_stage', 'selected') THEN 1 ELSE 0 END), 0)::int as evaluated_count`),
      db.raw(`COALESCE(SUM(CASE WHEN applications.status NOT IN ('shortlisted', 'rejected', 'next_stage', 'selected') THEN 1 ELSE 0 END), 0)::int as pending_candidates_count`)
    )
    .where('jobs.id', id)
    .groupBy('jobs.id')
    .first();
}

export async function updateJobService(db: Knex, id: string, input: JobUpdateInput): Promise<Job | undefined> {
  const payloadToUpdate = { ...input, updated_at: db.fn.now() };

  if (typeof payloadToUpdate.salary_range === 'object') payloadToUpdate.salary_range = JSON.stringify(payloadToUpdate.salary_range) as any;
  if (typeof payloadToUpdate.core_skills === 'object') payloadToUpdate.core_skills = JSON.stringify(payloadToUpdate.core_skills) as any;
  if (typeof payloadToUpdate.evaluation_criteria === 'object') payloadToUpdate.evaluation_criteria = JSON.stringify(payloadToUpdate.evaluation_criteria) as any;
  if (typeof payloadToUpdate.red_flags === 'object') payloadToUpdate.red_flags = JSON.stringify(payloadToUpdate.red_flags) as any;
  if (typeof payloadToUpdate.nice_to_have === 'object') payloadToUpdate.nice_to_have = JSON.stringify(payloadToUpdate.nice_to_have) as any;

  const [job] = await db('jobs')
    .where({ id })
    .update(payloadToUpdate)
    .returning('*');
  return job;
}

export async function closeJobService(db: Knex, id: string): Promise<void> {
  await db('jobs').where({ id }).update({ status: 'closed', updated_at: db.fn.now() });
}

export async function getJobCandidatesService(db: Knex, jobId: string): Promise<JobCandidate[]> {
  return db('applications')
    .join('candidates', 'applications.candidate_id', 'candidates.id')
    .where('applications.job_id', jobId)
    .select(
      'applications.id as application_id',
      'candidates.id as candidate_id',
      'candidates.name',
      'candidates.email',
      'candidates.phone',
      'applications.status',
      'applications.stage',
      'applications.stage1_score',
      'applications.resume_blob_url',
      'applications.audio_blob_url',
      'applications.submitted_at as applied_at'
    )
    .orderBy('applications.submitted_at', 'desc');
}

export function formatJobResponse(job: any) {
  return {
    ...job,
    job_posting: {
      role_overview: {
        job_title: job.title,
        department_team: job.department,
        work_type: job.work_type,
        employment_type: job.employment_type,
        required_experience_years: job.required_experience_years,
        salary_range: job.salary_range,
        opening_date: job.opening_date,
        closing_date: job.closing_date,
      },
      skill_requirement_level: job.skill_requirement_level,
      onboarding_training: job.onboarding_training,
      core_skills: job.core_skills,
      evaluation_criteria: job.evaluation_criteria,
      red_flags: job.red_flags,
      nice_to_have: job.nice_to_have,
      candidate_expectation: job.candidate_expectation,
      match_threshold: job.match_threshold,
    }
  };
}
