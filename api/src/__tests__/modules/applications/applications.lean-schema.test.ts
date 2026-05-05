import dotenv from 'dotenv';
dotenv.config();

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Knex, { type Knex as KnexType } from 'knex';
import { randomUUID } from 'node:crypto';
import { createCandidateService } from '../../../modules/candidate/candidate.service.js';
import { submitApplicationService, submitAudioService } from '../../../modules/applications/applications.service.js';
import { safeJsonParse } from '../../../utils/json.js';

const NON_LLD_CANDIDATE_COLUMNS = [
  'preferred_name',
  'current_city',
  'relocation_status',
  'linkedin_url',
  'portfolio_url',
  'gender_identity',
  'disability_status',
  'veteran_status',
  'future_opportunities_consent',
];

describe('Lean Schema & Stage 2 Integration', () => {
  let db: KnexType;
  let testJobId: string;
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

    const [job] = await db('jobs')
      .insert({
        id: randomUUID(),
        title: 'Lean Schema Test Job',
        description: 'Synthetic job created by applications.lean-schema.spec.ts',
        match_threshold: 60,
      })
      .returning('id');
    testJobId = job.id;
  });

  afterAll(async () => {
    if (createdApplicationIds.length > 0) {
      await db('applications').whereIn('id', createdApplicationIds).delete();
    }
    if (createdCandidateIds.length > 0) {
      await db('candidates').whereIn('id', createdCandidateIds).delete();
    }
    if (testJobId) {
      await db('jobs').where({ id: testJobId }).delete();
    }
    await db.destroy();
  });

  it('keeps the candidates table free of non-LLD columns', async () => {
    const result = await db.raw(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'candidates'`
    );
    const columnNames: string[] = result.rows.map((r: { column_name: string }) => r.column_name);
    for (const col of NON_LLD_CANDIDATE_COLUMNS) {
      expect(columnNames).not.toContain(col);
    }
  });

  it('writes extra fields to applications.form_data, not candidates', async () => {
    const candidate = await createCandidateService(db, {
      name: 'Vitest Candidate',
      email: `vitest_${Date.now()}_${randomUUID()}@example.com`,
      phone: '1234567890',
      consent_flag: true,
    });
    createdCandidateIds.push(candidate.id);

    const application = await submitApplicationService(db, candidate.id, testJobId, 'resume_url', 'screening', {
      form_data: {
        current_city: 'London',
        linkedin_url: 'https://linkedin.com/in/vitest',
      },
    });
    createdApplicationIds.push(application.id);

    const candRow = await db('candidates').where({ id: candidate.id }).first();
    expect(candRow).toBeDefined();
    expect(Object.keys(candRow)).not.toContain('current_city');
    expect(Object.keys(candRow)).not.toContain('linkedin_url');

    const appRow = await db('applications').where({ id: application.id }).first();
    const formData = safeJsonParse<any>(appRow.form_data, {});
    expect(formData.current_city).toBe('London');
    expect(formData.linkedin_url).toBe('https://linkedin.com/in/vitest');
  });

  it('preserves Stage 1 form_data when merging Stage 2 responses', async () => {
    const candidate = await createCandidateService(db, {
      name: 'Merge Tester',
      email: `merge_${Date.now()}_${randomUUID()}@example.com`,
      consent_flag: true,
    });
    createdCandidateIds.push(candidate.id);

    const application = await submitApplicationService(db, candidate.id, testJobId, 'resume_url', 'screening', {
      form_data: {
        current_city: 'New York',
        years_of_experience: 5,
      },
    });
    createdApplicationIds.push(application.id);

    await submitAudioService(db, application.id, 'audio_url', { technical_answer: 'Vitest is great' });

    const appRow = await db('applications').where({ id: application.id }).first();
    const formData = safeJsonParse<any>(appRow.form_data, {});

    expect(formData.current_city).toBe('New York');
    expect(formData.years_of_experience).toBe(5);
    expect(formData.stage2_responses?.technical_answer).toBe('Vitest is great');
  });
});
