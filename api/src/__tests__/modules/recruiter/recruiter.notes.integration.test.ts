/**
 * @file recruiter.notes.integration.test.ts
 * @description Integration tests for the Recruiter Notes feature.
 *
 * WHAT WE TEST:
 *   1. DB Schema — `recruiter_notes` column exists on `applications` table
 *   2. DB Persistence — notes can be written, read back, updated, and cleared
 *   3. `updated_at` timestamp is bumped on every note update
 *
 * TOOLS:
 *   - Vitest (test runner)
 *   - Knex (real DB connection — uses TEST_DB_NAME from .env)
 *   - Real PostgreSQL — NO mocks (true integration test)
 *
 * PREREQUISITES:
 *   - `MASTER_DB_HOST`, `MASTER_DB_USER`, `MASTER_DB_PASSWORD`, `TEST_DB_NAME` in .env
 *   - Migration `202605120000_add_recruiter_notes` must have been run
 *   - A test job row must be insertable
 *
 * HOW TO RUN:
 *   npm run test -- recruiter.notes.integration
 *
 * CLEANUP:
 *   All seed rows created by this test are deleted in afterAll.
 */

import dotenv from 'dotenv';
dotenv.config();

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Knex, { type Knex as KnexType } from 'knex';
import { randomUUID } from 'node:crypto';
import { createCandidateService } from '../../../modules/candidate/candidate.service.js';
import { submitApplicationService } from '../../../modules/applications/applications.service.js';

describe('Recruiter Notes — DB Integration', () => {
  let db: KnexType;
  let testJobId: string;
  let testCandidateId: string;
  let testApplicationId: string;

  // ── Setup ──────────────────────────────────────────────────────────────────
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

    // Seed a job
    const [job] = await db('jobs')
      .insert({
        id: randomUUID(),
        title: 'Notes Integration Test Job',
        description: 'Synthetic job — recruiter.notes.integration.test.ts',
        match_threshold: 60,
      })
      .returning('id');
    testJobId = job.id;

    // Seed a candidate
    const candidate = await createCandidateService(db, {
      name: 'Notes Test Candidate',
      email: `notes_test_${Date.now()}_${randomUUID()}@example.com`,
      phone: '9999999999',
      consent_flag: true,
    });
    testCandidateId = candidate.id;

    // Seed an application
    const application = await submitApplicationService(
      db,
      testCandidateId,
      testJobId,
      'https://blob.example.com/resume.pdf',
      'screening',
      { form_data: { current_city: 'Hyderabad' } }
    );
    testApplicationId = application.id;
  });

  // ── Teardown ───────────────────────────────────────────────────────────────
  afterAll(async () => {
    if (testApplicationId) {
      await db('applications').where({ id: testApplicationId }).delete();
    }
    if (testCandidateId) {
      await db('candidates').where({ id: testCandidateId }).delete();
    }
    if (testJobId) {
      await db('jobs').where({ id: testJobId }).delete();
    }
    await db.destroy();
  });

  // ── Tests ──────────────────────────────────────────────────────────────────

  /**
   * TC-DB-01: Schema check
   * Verifies that the migration was applied and `recruiter_notes` column exists.
   */
  it('TC-DB-01: applications table has a recruiter_notes column', async () => {
    const result = await db.raw(
      `SELECT column_name, data_type, is_nullable
       FROM information_schema.columns
       WHERE table_name = 'applications' AND column_name = 'recruiter_notes'`
    );

    expect(result.rows.length).toBe(1);

    const col = result.rows[0];
    expect(col.column_name).toBe('recruiter_notes');
    // Must be nullable (recruiter_notes is optional — new applications have NULL)
    expect(col.is_nullable).toBe('YES');
    // Must be a text-compatible type
    expect(['text', 'character varying', 'varchar'].some(t => col.data_type.includes(t))).toBe(true);
  });

  /**
   * TC-DB-02: Initial value is NULL
   * New applications must start with NULL recruiter_notes (no accidental default).
   */
  it('TC-DB-02: newly created application has NULL recruiter_notes', async () => {
    const row = await db('applications').where({ id: testApplicationId }).first();

    expect(row).toBeDefined();
    expect(row.recruiter_notes).toBeNull();
  });

  /**
   * TC-DB-03: Write a note
   * Simulates what updateApplicationNotesController does in the DB layer.
   */
  it('TC-DB-03: can write recruiter_notes to an application', async () => {
    const noteText = 'Strong communication skills, follow up next week.';

    await db('applications')
      .where({ id: testApplicationId })
      .update({ recruiter_notes: noteText, updated_at: db.fn.now() });

    const row = await db('applications').where({ id: testApplicationId }).first();
    expect(row.recruiter_notes).toBe(noteText);
  });

  /**
   * TC-DB-04: Overwrite / update note
   * Notes must be overwriteable (not append-only) since this is a scratchpad.
   */
  it('TC-DB-04: can overwrite an existing note', async () => {
    const updatedNote = 'Updated after technical round — strong TypeScript knowledge.';

    await db('applications')
      .where({ id: testApplicationId })
      .update({ recruiter_notes: updatedNote, updated_at: db.fn.now() });

    const row = await db('applications').where({ id: testApplicationId }).first();
    expect(row.recruiter_notes).toBe(updatedNote);
  });

  /**
   * TC-DB-05: updated_at is bumped
   * Every note update must refresh the updated_at timestamp.
   */
  it('TC-DB-05: updated_at timestamp is bumped after a notes update', async () => {
    // Read the current updated_at
    const before = await db('applications').where({ id: testApplicationId }).first();
    const beforeTs = new Date(before.updated_at).getTime();

    // Wait 1 second to ensure clock difference
    await new Promise(r => setTimeout(r, 1100));

    await db('applications')
      .where({ id: testApplicationId })
      .update({ recruiter_notes: 'Timestamp bump test', updated_at: db.fn.now() });

    const after = await db('applications').where({ id: testApplicationId }).first();
    const afterTs = new Date(after.updated_at).getTime();

    expect(afterTs).toBeGreaterThan(beforeTs);
  });

  /**
   * TC-DB-06: Clear a note (set to null)
   * Recruiters should be able to clear notes by sending an empty string or null.
   */
  it('TC-DB-06: can clear recruiter_notes by setting to null', async () => {
    await db('applications')
      .where({ id: testApplicationId })
      .update({ recruiter_notes: null, updated_at: db.fn.now() });

    const row = await db('applications').where({ id: testApplicationId }).first();
    expect(row.recruiter_notes).toBeNull();
  });

  /**
   * TC-DB-07: recruiter_notes is isolated — NOT mixed into form_data
   * The LLD requires recruiter_notes to be its own column, not stored inside
   * the form_data JSONB blob (which goes to the AI pipeline).
   */
  it('TC-DB-07: recruiter_notes is NOT stored inside form_data JSONB', async () => {
    const testNote = 'This note must stay in its own column, not form_data.';

    await db('applications')
      .where({ id: testApplicationId })
      .update({ recruiter_notes: testNote, updated_at: db.fn.now() });

    const row = await db('applications').where({ id: testApplicationId }).first();

    // recruiter_notes must be its own column
    expect(row.recruiter_notes).toBe(testNote);

    // form_data must NOT contain recruiter_notes
    let formData: any = {};
    if (row.form_data) {
      try {
        formData = typeof row.form_data === 'string' ? JSON.parse(row.form_data) : row.form_data;
      } catch {}
    }
    expect(formData).not.toHaveProperty('recruiter_notes');
  });
});
