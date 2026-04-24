import { Knex } from 'knex';
import { Candidate, CandidateInput } from './candidate.types.js';

export async function createCandidateService(db: Knex, input: CandidateInput): Promise<Candidate> {
  const [candidate] = await db('candidates')
    .insert(input)
    .onConflict('email')
    .merge() // Upsert pattern if they already exist
    .returning('*');

  return candidate;
}

export async function listCandidatesService(db: Knex): Promise<Candidate[]> {
  return db('candidates').orderBy('created_at', 'desc');
}

export async function getCandidateService(db: Knex, id: string): Promise<Candidate | undefined> {
  return db('candidates').where({ id }).first();
}

/**
 * Full AI report card for a candidate — LLD section 3.5
 * Returns candidate → all applications → their ai_reports + per-agent results
 */
export async function getCandidateReportService(db: Knex, candidateId: string) {
  const candidate = await db('candidates').where({ id: candidateId }).first();
  if (!candidate) return null;

  // Get all applications for this candidate
  const applications = await db('applications')
    .where({ candidate_id: candidateId })
    .orderBy('submitted_at', 'desc');

  // For each application, attach ai_report + agent results
  const applicationsWithReports = await Promise.all(
    applications.map(async (app) => {
      const report = await db('ai_reports')
        .where({ application_id: app.id })
        .first();

      const agentResults = report
        ? await db('ai_agent_results')
            .where({ report_id: report.id })
            .orderBy('created_at', 'asc')
        : [];

      const job = await db('jobs').where({ id: app.job_id }).first();

      return {
        ...app,
        job: job ? { id: job.id, title: job.title, department: job.department } : null,
        ai_report: report
          ? {
              ...report,
              agent_results: agentResults,
            }
          : null,
      };
    })
  );

  return {
    candidate,
    applications: applicationsWithReports,
  };
}