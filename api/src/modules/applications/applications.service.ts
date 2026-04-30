import { Knex } from 'knex';
import { Application, ApplicationInput } from './applications.types.js';

function parseJsonValue(value: unknown): unknown {
  if (value == null) return null;
  if (typeof value !== 'string') return value;

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export async function submitApplicationService(
  db: Knex, 
  candidateId: string, 
  jobId: string, 
  resumeBlobUrl: string | null, 
  status: string = 'submitted',
  applicationData: Partial<import('./applications.types.js').ApplicationFormData> = {}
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
  const screeningResult = await db('ai_screening_results').where({ application_id: id }).first();
  const resumeParse = await db('resume_parses').where({ application_id: id }).first();
  const report = await db('ai_reports').where({ application_id: id }).first();

  let agentResults: any[] = [];
  if (report) {
    agentResults = await db('ai_agent_results').where({ report_id: report.id });
  }

  const parsedResumeParse = resumeParse
    ? {
        ...resumeParse,
        skills: parseJsonValue(resumeParse.skills),
        experience: parseJsonValue(resumeParse.experience),
        projects: parseJsonValue(resumeParse.projects),
        education: parseJsonValue(resumeParse.education),
        achievements: parseJsonValue(resumeParse.achievements),
        certifications: parseJsonValue(resumeParse.certifications),
        publications: parseJsonValue(resumeParse.publications),
        extra_sections: parseJsonValue(resumeParse.extra_sections),
        metadata: parseJsonValue(resumeParse.metadata),
      }
    : null;

  const stage1Output =
    screeningResult || parsedResumeParse
      ? {
          stage: 1,
          screening_result: screeningResult
            ? {
                score: screeningResult.score,
                description: screeningResult.description,
              }
            : null,
          non_sensitive_data: parsedResumeParse
            ? {
                summary: parsedResumeParse.summary,
                skills: parsedResumeParse.skills,
                experience: parsedResumeParse.experience,
                projects: parsedResumeParse.projects,
                education: parsedResumeParse.education,
                achievements: parsedResumeParse.achievements,
                certifications: parsedResumeParse.certifications,
                publications: parsedResumeParse.publications,
                extra_sections: parsedResumeParse.extra_sections,
                metadata: parsedResumeParse.metadata,
              }
            : null,
          sensitive_data: {
            location: {
              city: candidate?.current_city || null,
              country: candidate?.current_city ? 'IN' : null,
            },
            links: {
              linkedin: candidate?.linkedin_url || null,
              github: "https://github.com/Sricharan-2690",
              portfolio: candidate?.portfolio_url || null,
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
    skills: parseJsonValue((application as any).skills),
    stage2_interview_context: parseJsonValue((application as any).stage2_interview_context),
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
  const update: Record<string, unknown> = {
    audio_blob_url: audioBlobUrl,
    form_data: formResponses,
    status: 'processing',
    updated_at: db.fn.now(),
  };

  if (stage2InterviewContext !== undefined) {
    update.stage2_interview_context = stage2InterviewContext;
  }

  await db('applications').where({ id }).update(update);
}
