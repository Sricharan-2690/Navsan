import { Knex } from 'knex';
import { Application, ApplicationInput } from './applications.types.js';
import { safeJsonParse } from '../../utils/json.js';

export async function submitApplicationService(
  db: Knex, 
  candidateId: string, 
  jobId: string, 
  resumeBlobUrl: string | null, 
  status: string = 'submitted',
  applicationData: any = {}
): Promise<Application> {
  const payload = { ...applicationData } as Record<string, unknown>;

  // Ensure JSONB skills is always valid JSON text for Postgres.
  if (payload.skills !== undefined) {
    payload.skills = JSON.stringify(payload.skills);
  }

  const [application] = await db('applications')
    .insert({
      candidate_id: candidateId,
      job_id: jobId,
      status: status,
      resume_blob_url: resumeBlobUrl,
      ...payload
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
  const job = await db('jobs')
    .where({ id: application.job_id })
    .select('id', 'title', 'department', 'location', 'status', 'match_threshold')
    .first();
  const report = await db('ai_reports').where({ application_id: id }).first();

  let agentResults: any[] = [];
  if (report) {
    agentResults = await db('ai_agent_results').where({ report_id: report.id });
  }

  // Stage 1 only writes applications.stage1_score (per LLD Section 5.1).
  // Anything richer (description text, parsed sections) lives in ai_reports
  // once Stage 2 runs.
  const formData = safeJsonParse<any>((application as any).form_data, {});
  const stage1Output = application.stage1_score !== null && application.stage1_score !== undefined
    ? {
        stage: 1,
        screening_result: { score: application.stage1_score },
        diagnostics: safeJsonParse((application as any).stage1_diagnostics, null),
        sensitive_data: {
          location: {
            city: formData?.current_city || null,
            country: formData?.current_city ? 'IN' : null,
          },
          links: {
            linkedin: formData?.linkedin_url || null,
            portfolio: formData?.portfolio_url || null,
          },
        },
      }
    : null;

  const stage2Output = report
    ? {
        applications: {
          status: application.status,
        },
        ai_reports: report,
        ai_agent_results: agentResults,
      }
    : null;

  const applicationOut = {
    ...application,
    skills: safeJsonParse((application as any).skills, []),
    stage1_diagnostics: safeJsonParse((application as any).stage1_diagnostics, null),
    stage2_interview_context: safeJsonParse((application as any).stage2_interview_context, null),
  };

  let questions_and_transcript = null;
  if (applicationOut.stage2_interview_context && applicationOut.stage2_interview_context.transcript) {
    questions_and_transcript = {
      transcript: applicationOut.stage2_interview_context.transcript,
      questions: applicationOut.stage2_interview_context.transcript.questions || [],
    };
  }

  delete applicationOut.stage2_interview_context;
  delete (applicationOut as any).stage1_reasoning;
  delete (applicationOut as any).parsed_resume;

  return {
    application: applicationOut,
    candidate,
    job: job ?? null,
    stage1_output: stage1Output,
    questions_and_transcript,
    stage2_output: stage2Output,
  };
}

export async function submitAudioService(
  db: Knex,
  id: string,
  audioBlobUrl: string | null,
  formResponses: any,
  stage2InterviewContext?: Record<string, unknown> | null
): Promise<void> {
  // Fetch existing application to preserve form_data (Stage 1 info like city, linkedin)
  const existingApp = await db('applications').where({ id }).first();
  const existingFormData = safeJsonParse<Record<string, unknown>>(existingApp?.form_data, {});

  const update: Record<string, unknown> = {
    audio_blob_url: audioBlobUrl,
    // Merge: Stage 2 responses go under their own key, preserving Stage 1 data
    form_data: JSON.stringify({
      ...existingFormData,
      stage2_responses: formResponses,
    }),
    stage: 2,
    status: 'processing',
    updated_at: db.fn.now(),
  };

  if (stage2InterviewContext !== undefined) {
    update.stage2_interview_context = JSON.stringify(stage2InterviewContext);
  }

  await db('applications').where({ id }).update(update);
}
