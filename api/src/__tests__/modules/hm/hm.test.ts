import dotenv from 'dotenv';
dotenv.config();

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Knex, { type Knex as KnexType } from 'knex';
import { randomUUID } from 'node:crypto';
import { getHmEscalatedApplicationsService } from '../../../modules/hm/hm.service.js';
import { createCandidateService } from '../../../modules/candidate/candidate.service.js';
import { submitApplicationService } from '../../../modules/applications/applications.service.js';
import { performRecruiterAction } from '../../../modules/recruiter/recruiter.service.js';

describe('HM Dashboard Service Unit Tests', () => {
  let db: KnexType;
  let testJobId: string;
  let testUserId: string; // The HM
  let testRecruiterId: string;
  const createdIds = { apps: [] as string[], candidates: [] as string[] };

  beforeAll(async () => {
    db = Knex({
      client: 'pg',
      connection: {
        host: process.env.MASTER_DB_HOST || 'localhost',
        port: Number(process.env.MASTER_DB_PORT) || 5432,
        user: process.env.MASTER_DB_USER || 'postgres',
        password: process.env.MASTER_DB_PASSWORD || 'postgres',
        database: process.env.TEST_DB_NAME || process.env.MASTER_DB_NAME || 'talentbridge_master',
        ssl: process.env.MASTER_DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
      },
    });

    testUserId = randomUUID();
    testRecruiterId = randomUUID();
    await db('users').insert([
      { id: testUserId, email: `hm_${Date.now()}@talentbridge.io`, name: 'Test HM', role: 'hiring_manager' },
      { id: testRecruiterId, email: `rec_${Date.now()}@talentbridge.io`, name: 'Test Recruiter', role: 'recruiter' }
    ]);

    testJobId = randomUUID();
    await db('jobs').insert({
      id: testJobId,
      title: 'HM Dashboard Test Job',
      description: 'Job for testing hm logic',
      status: 'active',
      hiring_manager_id: testUserId // Assigned to the HM
    });
  });

  afterAll(async () => {
    if (createdIds.apps.length > 0) {
      await db('recruiter_actions').whereIn('application_id', createdIds.apps).delete();
      await db('applications').whereIn('id', createdIds.apps).delete();
    }
    if (createdIds.candidates.length > 0) {
      await db('candidates').whereIn('id', createdIds.candidates).delete();
    }
    await db('jobs').where({ id: testJobId }).delete();
    await db('users').whereIn('id', [testUserId, testRecruiterId]).delete();
    await db.destroy();
  });

  it('fetches escalated applications only for the assigned HM', async () => {
    // 1. Create candidate & application
    const candidate = await createCandidateService(db, { name: 'HM Tester', email: `hm_test_${Date.now()}@example.com`, consent_flag: true });
    createdIds.candidates.push(candidate.id);

    const application = await submitApplicationService(db, candidate.id, testJobId, 'resume_url', 'review_ready', {});
    createdIds.apps.push(application.id);

    // Update AI score
    await db('applications').where({ id: application.id }).update({ stage1_score: 85 });

    // 2. Escalate via recruiter
    await performRecruiterAction(db, application.id, testRecruiterId, { action: 'escalate_to_hm', reason: 'Please review this portfolio' });

    // 3. Fetch dashboard as HM
    const results = await getHmEscalatedApplicationsService(db, testUserId);
    expect(results.length).toBeGreaterThan(0);
    
    const app = results.find(r => r.id === application.id);
    expect(app).toBeDefined();
    expect(app?.job_title).toBe('HM Dashboard Test Job');
    expect(app?.hm_notes).toBe('Please review this portfolio');
    expect(app?.hm_score).toBeGreaterThan(0);
    expect(app?.recency_hours).toBeDefined();
  });

  it('returns an empty array if the HM queries a job they do not own', async () => {
    const fakeHmId = randomUUID();
    const results = await getHmEscalatedApplicationsService(db, fakeHmId);
    expect(results.length).toBe(0);
  });
});
