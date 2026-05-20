import { Knex } from 'knex';
import { envConfig } from '../../config/env.js';

export async function getHmEscalatedApplicationsService(db: Knex, hiringManagerId: string) {
  // Query to fetch escalated applications by joining the applications table with recruiter_actions
  // filtering for the latest escalate_to_hm action, and strictly enforcing HM data isolation.
  
  const applications = await db('applications')
    .join('jobs', 'applications.job_id', 'jobs.id')
    .join('candidates', 'applications.candidate_id', 'candidates.id')
    .join('recruiter_actions', function() {
      this.on('applications.id', '=', 'recruiter_actions.application_id')
        .andOn('recruiter_actions.created_at', '=', db.raw('(SELECT MAX(created_at) FROM recruiter_actions WHERE application_id = applications.id AND action = ?)', ['escalate_to_hm']))
    })
    .where('jobs.hiring_manager_id', hiringManagerId)
    .andWhere('applications.status', 'review_ready')
    .select(
      'applications.id',
      'applications.status',
      'applications.stage1_score',
      'candidates.name as candidate_name',
      'jobs.title as job_title',
      'recruiter_actions.reason as hm_notes',
      'recruiter_actions.created_at as escalated_at'
    );

  const now = Date.now();

  const sortedApplications = applications.map(app => {
    const escalatedAt = new Date(app.escalated_at).getTime();
    
    // Recency explicitly defined as hours since escalation action
    const recencyHours = Math.max(0, (now - escalatedAt) / (1000 * 60 * 60));
    
    // To mix with AI score (0-100), we map recency such that 0 hours = 100 points, 
    // and points decay over 30 days (720 hours).
    const recencyScore = Math.max(0, 100 - (recencyHours * (100 / 720)));
    const aiScore = app.stage1_score || 0;
    
    const hmScore = (aiScore * envConfig.HM_SCORE_WEIGHT) + (recencyScore * envConfig.HM_RECENCY_WEIGHT);

    return {
      ...app,
      recency_hours: recencyHours,
      hm_score: hmScore
    };
  }).sort((a, b) => b.hm_score - a.hm_score);

  return sortedApplications;
}
