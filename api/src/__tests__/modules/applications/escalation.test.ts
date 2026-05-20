import dotenv from 'dotenv';
dotenv.config();

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Knex, { type Knex as KnexType } from 'knex';
import { randomUUID } from 'node:crypto';
import { createCandidateService } from '../../../modules/candidate/candidate.service.js';
import { submitApplicationService } from '../../../modules/applications/applications.service.js';
import { performRecruiterAction } from '../../../modules/recruiter/recruiter.service.js';

describe('Candidate Escalation Unit Tests', () => {
  let db: KnexType;
  let testJobId: string;
  let testUserId: string;
  const createdCandidateIds: string[] = [];
  const createdApplicationIds: string[] = [];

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

    // Setup: Create a dummy job and user
    const [job] = await db('jobs')
      .insert({
        id: randomUUID(),
        title: 'Escalation Test Job',
        description: 'Job for testing escalation logic',
        status: 'active'
      })
      .returning('id');
    testJobId = job.id;

    // Create a dummy user to satisfy foreign key constraints in recruiter_actions
    testUserId = randomUUID();
    await db('users').insert({
      id: testUserId,
      email: `recruiter_${Date.now()}@talentbridge.io`,
      name: 'Test Recruiter',
      role: 'recruiter'
    });
  });

  afterAll(async () => {
    if (createdApplicationIds.length > 0) {
      await db('recruiter_actions').whereIn('application_id', createdApplicationIds).delete();
      await db('applications').whereIn('id', createdApplicationIds).delete();
    }
    if (createdCandidateIds.length > 0) {
      await db('candidates').whereIn('id', createdCandidateIds).delete();
    }
    if (testUserId) {
      await db('users').where({ id: testUserId }).delete();
    }
    if (testJobId) {
      await db('jobs').where({ id: testJobId }).delete();
    }
    await db.destroy();
  });

  it('successfully escalates an application in review_ready status', async () => {
    // 1. Create a candidate and application
    const candidate = await createCandidateService(db, {
      name: 'Escalation Tester',
      email: `escalate_${Date.now()}@example.com`,
      consent_flag: true,
    });
    createdCandidateIds.push(candidate.id);

    const application = await submitApplicationService(
      db, 
      candidate.id, 
      testJobId, 
      'resume_url', 
      'review_ready', // Initial status
      {}
    );
    createdApplicationIds.push(application.id);

    // 2. Perform escalation
    const target = 'Hiring Manager';
    const note = 'Highly recommended for technical skills';
    
    const actionRecord = await performRecruiterAction(
      db,
      application.id,
      testUserId,
      {
        action: 'escalate_to_hm',
        reason: `Escalated to ${target}: ${note}`
      }
    );

    // 3. Assertions
    expect(actionRecord).toBeDefined();
    expect(actionRecord.action).toBe('escalate_to_hm');
    expect(actionRecord.reason).toContain(target);
    expect(actionRecord.reason).toContain(note);

    // Verify audit log in DB
    const logEntry = await db('recruiter_actions')
      .where({ application_id: application.id, action: 'escalate_to_hm' })
      .first();
    expect(logEntry).toBeDefined();
    expect(logEntry.reason).toBe(`Escalated to ${target}: ${note}`);

    // Verify application status remains review_ready (per ACTION_TO_STATUS map)
    const updatedApp = await db('applications').where({ id: application.id }).first();
    expect(updatedApp.status).toBe('review_ready');
  });

  it('fails to escalate a non-existent application', async () => {
    const fakeId = randomUUID();
    await expect(
      performRecruiterAction(db, fakeId, testUserId, {
        action: 'escalate_to_hm',
        reason: 'Should fail'
      })
    ).rejects.toThrow('Application not found');
  });

  it('fails to escalate an application in an invalid state (e.g. shortlisted)', async () => {
    // 1. Create application in 'shortlisted' status
    const candidate = await createCandidateService(db, {
      name: 'Status Tester',
      email: `status_${Date.now()}@example.com`,
      consent_flag: true,
    });
    createdCandidateIds.push(candidate.id);

    const application = await submitApplicationService(
      db, 
      candidate.id, 
      testJobId, 
      'resume_url', 
      'shortlisted', // Invalid status for escalation in our rules
      {}
    );
    createdApplicationIds.push(application.id);

    // 2. Attempt escalation (should be rejected by ALLOWED_RECRUITER_TRANSITIONS)
    await expect(
      performRecruiterAction(db, application.id, testUserId, {
        action: 'escalate_to_hm',
        reason: 'Should fail'
      })
    ).rejects.toThrow(/Cannot apply action "escalate_to_hm"/);
  });
});
