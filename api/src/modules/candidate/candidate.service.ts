import { Knex } from 'knex';
import { Candidate, CandidateInput } from './candidate.types.js';

import { safeJsonParse } from '../../utils/json.js';

export async function createCandidateService(db: Knex, input: CandidateInput): Promise<Candidate> {
  const [candidate] = await db('candidates')
    .insert(input)
    .onConflict('email')
    .merge() // Upsert pattern if they already exist
    .returning('*');

  return candidate;
}

export async function listCandidatesService(db: Knex): Promise<any[]> {
  // Use a subquery to get only the latest application ID per candidate
  // to avoid duplicate candidate rows in the list.
  const candidates = await db('candidates as c')
    .leftJoin(
      db('applications')
        .select('candidate_id')
        .max('submitted_at as latest_sub')
        .groupBy('candidate_id')
        .as('latest_app'),
      'c.id',
      'latest_app.candidate_id'
    )
    .leftJoin('applications as a', function() {
      this.on('c.id', '=', 'a.candidate_id').andOn('a.submitted_at', '=', 'latest_app.latest_sub');
    })
    .select(
      'c.*',
      'a.form_data'
    )
    .orderBy('c.created_at', 'desc');

  // Map results to extract city from form_data
  return candidates.map(cand => {
    const formData = safeJsonParse<any>(cand.form_data, {});
    return {
      ...cand,
      current_city: formData.current_city || null,
      // We remove the raw form_data from the candidate list to keep it lean
      form_data: undefined 
    };
  });
}

export async function getCandidateService(db: Knex, id: string): Promise<Candidate | undefined> {
  const candidate = await db('candidates').where({ id }).first();
  if (!candidate) return undefined;

  const latestApp = await db('applications')
    .where({ candidate_id: id })
    .orderBy('submitted_at', 'desc')
    .select('form_data')
    .first();

  const formData = safeJsonParse<any>(latestApp?.form_data, {});
  return {
    ...candidate,
    current_city: formData.current_city || null,
  };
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