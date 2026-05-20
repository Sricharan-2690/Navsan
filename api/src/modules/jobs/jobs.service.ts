import { Knex } from 'knex';
import { randomUUID } from 'crypto';
import {
  Job,
  JobCandidate,
  JobInput,
  JOB_METADATA_FIELDS,
  JobMetadata,
  JobUpdateInput,
} from './jobs.types.js';
import { safeJsonParse } from '../../utils/json.js';
import { signBlobUrlsForClient } from '../../utils/blobStorage.js';

// 'draft' is intentionally excluded — it is an admin-only internal state and must never surface in recruiter or candidate list views.
const LISTABLE_JOB_STATUSES = ['active', 'paused', 'closed'] as const;

const recruiterPipelineStatuses = [
  'shortlisted',
  'technical_interview',
  'hr_round',
  'offer',
  'selected',
  'rejected',
  'next_stage', // legacy status kept for already-created rows
];

/**
 * Split a flat input into scalar columns + the JSONB metadata fields per
 * LLD Section 2.3 hybrid. Returns `[scalars, metadata]` where:
 *   - `scalars` carries every key NOT in JOB_METADATA_FIELDS (writable
 *     columns + anything else the caller passed)
 *   - `metadata` carries only the keys that belong inside `job_metadata`,
 *     skipping `undefined` values so partial updates don't wipe siblings.
 */
function splitJobMetadata(
  input: JobInput | JobUpdateInput,
): { scalars: Record<string, unknown>; metadata: Partial<JobMetadata> } {
  const metadataKeys = new Set<string>(JOB_METADATA_FIELDS);
  const scalars: Record<string, unknown> = {};
  const metadata: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (metadataKeys.has(key)) {
      if (value !== undefined) metadata[key] = value;
    } else {
      scalars[key] = value;
    }
  }
  return { scalars, metadata: metadata as Partial<JobMetadata> };
}

export async function createJobService(
  db: Knex,
  input: JobInput,
  userId: string,
): Promise<Job> {
  return await db.transaction(async (trx) => {
    const { scalars, metadata } = splitJobMetadata(input);
    const { stage2_questions, ...restScalars } = scalars as Record<string, any>;
    const normalizedStage2Questions =
      stage2_questions === undefined
        ? undefined
        : stage2_questions === null
          ? []
          : normalizeStage2Questions(stage2_questions);

    const [job] = await trx('jobs')
      .insert({
        ...restScalars,
        created_by: userId,
        job_metadata: JSON.stringify(metadata),
      })
      .returning('*');

    // Seed user-provided questions into job_question_pools so Stage 2 uses them
    // immediately (before AI-generated questions arrive).
    if (Array.isArray(normalizedStage2Questions) && normalizedStage2Questions.length > 0) {
      await upsertUserProvidedQuestions(trx, job.id, normalizedStage2Questions);
    }

    return job;
  });
}

export async function listJobsService(
  db: Knex,
  filters?: { location?: string; department?: string },
): Promise<Job[]> {
  // Lazy auto-close expired jobs before fetching the list. Backed by
  // idx_jobs_closing_date partial index.
  await db('jobs')
    .where('status', 'active')
    .whereNotNull('closing_date')
    .where('closing_date', '<=', db.fn.now())
    .update({ status: 'closed', updated_at: db.fn.now() });

  const query = db('jobs')
    .leftJoin('applications', 'jobs.id', 'applications.job_id')
    .select(
      'jobs.*',
      db.raw('COUNT(applications.id)::int as applied_count'),
      db.raw(
        `COALESCE(SUM(CASE WHEN applications.status = ANY(?::text[]) THEN 1 ELSE 0 END), 0)::int as evaluated_count`,
        [recruiterPipelineStatuses],
      ),
      db.raw(
        `COALESCE(SUM(CASE WHEN applications.status <> ALL(?::text[]) THEN 1 ELSE 0 END), 0)::int as pending_candidates_count`,
        [recruiterPipelineStatuses],
      ),
    )
    .whereIn('jobs.status', LISTABLE_JOB_STATUSES)
    .groupBy('jobs.id')
    .orderBy('jobs.created_at', 'desc');

  if (filters?.location) {
    query.where('jobs.location', 'ilike', `%${filters.location}%`);
  }
  if (filters?.department) {
    query.where('jobs.department', 'ilike', `%${filters.department}%`);
  }

  return query;
}

export async function getJobFiltersService(db: Knex) {
  const locations = await db('jobs')
    .whereIn('status', LISTABLE_JOB_STATUSES)
    .whereNotNull('location')
    .distinct('location')
    .pluck('location');

  const departments = await db('jobs')
    .whereIn('status', LISTABLE_JOB_STATUSES)
    .whereNotNull('department')
    .distinct('department')
    .pluck('department');

  return { locations, departments };
}

export async function getJobService(db: Knex, id: string): Promise<Job | undefined> {
  // Lazy auto-close this specific job if expired.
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
      db.raw(
        `COALESCE(SUM(CASE WHEN applications.status = ANY(?::text[]) THEN 1 ELSE 0 END), 0)::int as evaluated_count`,
        [recruiterPipelineStatuses],
      ),
      db.raw(
        `COALESCE(SUM(CASE WHEN applications.status <> ALL(?::text[]) THEN 1 ELSE 0 END), 0)::int as pending_candidates_count`,
        [recruiterPipelineStatuses],
      ),
    )
    .where('jobs.id', id)
    .groupBy('jobs.id')
    .first();
}

export async function updateJobService(
  db: Knex,
  id: string,
  input: JobUpdateInput,
): Promise<Job | undefined> {
  return await db.transaction(async (trx) => {
    const { scalars, metadata } = splitJobMetadata(input);
    const { stage2_questions, ...restScalars } = scalars as Record<string, any>;

    // Partial-update semantics: merge into the existing JSONB so unrelated
    // sibling keys aren't wiped. The `||` operator concatenates JSONB objects.
    const updatePayload: Record<string, unknown> = {
      ...restScalars,
      updated_at: trx.fn.now(),
    };
    if (Object.keys(metadata).length > 0) {
      updatePayload.job_metadata = trx.raw('job_metadata || ?::jsonb', [
        JSON.stringify(metadata),
      ]);
    }

    const [job] = await trx('jobs').where({ id }).update(updatePayload).returning('*');

    // Only touch job_question_pools when stage2_questions is explicitly provided.
    if (stage2_questions !== undefined) {
      const normalized = stage2_questions === null ? [] : normalizeStage2Questions(stage2_questions);
      await upsertUserProvidedQuestions(trx, id, normalized);
    }

    return job;
  });
}

export async function closeJobService(db: Knex, id: string): Promise<void> {
  await db('jobs').where({ id }).update({ status: 'closed', updated_at: db.fn.now() });
}

export async function getJobCandidatesService(db: Knex, jobId: string): Promise<JobCandidate[]> {
  const candidates = await db('applications')
    .join('candidates', 'applications.candidate_id', 'candidates.id')
    .leftJoin('ai_reports', 'applications.id', 'ai_reports.application_id')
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
      'applications.stage1_diagnostics',
      'applications.resume_blob_url',
      'applications.audio_blob_url',
      'applications.submitted_at as applied_at',
      'ai_reports.overall_score',
      'ai_reports.combined_report',
    )
    .orderBy('applications.submitted_at', 'desc');

  return candidates.map((row: any) => {
    let score_breakdown: Record<string, any> | null = null;

    if (row.combined_report) {
      const report = safeJsonParse<any>(row.combined_report, null);
      if (report && report.score_breakdown) {
        score_breakdown = {};
        for (const [key, value] of Object.entries(report.score_breakdown)) {
          if (typeof value === 'object' && value !== null && 'score' in value) {
            score_breakdown[key] = { score: (value as any).score };
          } else if (key === 'final_score') {
            score_breakdown[key] = value;
          }
        }
      }
    }

    return {
      application_id: row.application_id,
      candidate_id: row.candidate_id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      status: row.status,
      stage: row.stage,
      stage1_score: row.stage1_score,
      stage1_diagnostics: row.stage1_diagnostics,
      ...signBlobUrlsForClient(
        {
          resume_blob_url: row.resume_blob_url,
          audio_blob_url: row.audio_blob_url,
        },
        60,
      ),
      applied_at: row.applied_at,
      overall_score: row.overall_score,
      score_breakdown,
    };
  });
}

/**
 * Format a raw `jobs` row for the API response. Un-nests `job_metadata` onto
 * the top level of the returned object so existing consumers that read e.g.
 * `job.salary_range` keep working — and also exposes the canonical nested
 * `job_posting` shape the recruiter UI built against.
 */
export async function formatJobResponse(db: Knex, job: any, preloadedPool?: any) {
  const meta: JobMetadata = job?.job_metadata ?? {};

  // preloadedPool lets list callers skip the per-job query (avoids N+1).
  const pool = preloadedPool ?? await db('job_question_pools').where({ job_id: job.id }).first();
  const userProvidedQuestions = pool
    ? parsePoolQuestions(pool.questions).filter((q: any) => q?.source === 'user_provided')
    : [];
  const stage2Questions = userProvidedQuestions.map((q: any) => q.question_text);

  return {
    ...job,
    stage2_questions: normalizeStage2Questions(stage2Questions),
    // Backward-compat: expose the metadata fields flat at the top level too.
    // Future consumers should read from `job_metadata` directly.
    salary_range: meta.salary_range ?? null,
    core_skills: meta.core_skills ?? null,
    evaluation_criteria: meta.evaluation_criteria ?? null,
    red_flags: meta.red_flags ?? null,
    nice_to_have: meta.nice_to_have ?? null,
    onboarding_training: meta.onboarding_training ?? null,
    candidate_expectation: meta.candidate_expectation ?? null,
    hiring_manager_id: job.hiring_manager_id ?? null,
    job_posting: {
      role_overview: {
        job_title: job.title,
        department_team: job.department,
        work_type: job.work_type,
        employment_type: job.employment_type,
        required_experience_years: job.required_experience_years,
        salary_range: meta.salary_range ?? null,
        opening_date: job.opening_date,
        closing_date: job.closing_date,
      },
      skill_requirement_level: job.skill_requirement_level,
      onboarding_training: meta.onboarding_training ?? null,
      core_skills: meta.core_skills ?? null,
      evaluation_criteria: meta.evaluation_criteria ?? null,
      red_flags: meta.red_flags ?? null,
      nice_to_have: meta.nice_to_have ?? null,
      candidate_expectation: meta.candidate_expectation ?? null,
      match_threshold: job.match_threshold,
    },
  };
}

function normalizeStage2Questions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const questions = [...new Set(value.map((q) => String(q ?? '').trim()).filter(Boolean))];
  if (questions.length > 50) {
    console.warn(`[normalizeStage2Questions] Truncating ${questions.length} questions to 50 (maximum allowed)`);
  }
  return questions.slice(0, 50);
}

type JobQuestionPoolQuestion = {
  qid: string;
  skill_name?: string;
  difficulty?: string;
  question_text: string;
  expected_keywords?: string[];
  source?: string;
};

function parsePoolQuestions(raw: any): JobQuestionPoolQuestion[] {
  if (Array.isArray(raw)) return raw as JobQuestionPoolQuestion[];
  if (typeof raw === 'string') return safeJsonParse<JobQuestionPoolQuestion[]>(raw, []);
  return [];
}

async function upsertUserProvidedQuestions(db: Knex, jobId: string, questions: string[]): Promise<void> {
  const existingPool = await db('job_question_pools').where({ job_id: jobId }).first();
  const existingQuestions = existingPool ? parsePoolQuestions(existingPool.questions) : [];

  const aiQuestions = existingQuestions.filter((q) => q?.source !== 'user_provided');
  const userProvided: JobQuestionPoolQuestion[] = questions.map((text) => ({
    qid: randomUUID(),
    skill_name: 'General',
    difficulty: 'General',
    question_text: text,
    expected_keywords: [],
    source: 'user_provided',
  }));

  const finalQuestions = [...userProvided, ...aiQuestions];

  if (existingPool) {
    await db('job_question_pools')
      .where({ job_id: jobId })
      .update({ questions: JSON.stringify(finalQuestions), updated_at: db.fn.now() });
  } else {
    await db('job_question_pools').insert({
      job_id: jobId,
      questions: JSON.stringify(finalQuestions),
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    });
  }
}

// Strips AI thresholds, scoring weights, disqualifier rules, and pipeline counts.
export function formatPublicJobResponse(job: any) {
  const meta: JobMetadata = job?.job_metadata ?? {};
  const {
    match_threshold: _match_threshold,
    job_metadata: _job_metadata,
    applied_count: _applied_count,
    evaluated_count: _evaluated_count,
    pending_candidates_count: _pending_candidates_count,
    skill_requirement_level: _skill_requirement_level,
    ...publicJob
  } = job ?? {};
  void _match_threshold;
  void _job_metadata;
  void _applied_count;
  void _evaluated_count;
  void _pending_candidates_count;
  void _skill_requirement_level;
  return {
    ...publicJob,
    salary_range: meta.salary_range ?? null,
    core_skills: meta.core_skills ?? null,
    nice_to_have: meta.nice_to_have ?? null,
    onboarding_training: meta.onboarding_training ?? null,
    candidate_expectation: meta.candidate_expectation ?? null,
    hiring_manager_id: job.hiring_manager_id ?? null,
    job_posting: {
      role_overview: {
        job_title: job.title,
        department_team: job.department,
        work_type: job.work_type,
        employment_type: job.employment_type,
        required_experience_years: job.required_experience_years,
        salary_range: meta.salary_range ?? null,
        opening_date: job.opening_date,
        closing_date: job.closing_date,
      },
      onboarding_training: meta.onboarding_training ?? null,
      core_skills: meta.core_skills ?? null,
      nice_to_have: meta.nice_to_have ?? null,
      candidate_expectation: meta.candidate_expectation ?? null,
    },
  };
}
