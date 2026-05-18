import dotenv from 'dotenv';
dotenv.config();

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Knex, { type Knex as KnexType } from 'knex';
import { randomUUID } from 'node:crypto';
import { closeJobService, getJobFiltersService, listJobsService } from '../../../modules/jobs/jobs.service.js';

/**
 * Integration tests: real Postgres (same env pattern as applications.lean-schema.test.ts).
 * Covers list + close behaviour for active / paused / closed jobs.
 */
describe('jobs close + list (integration)', () => {
  let db: KnexType;
  const jobIds: string[] = [];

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
  });

  afterAll(async () => {
    if (jobIds.length > 0) {
      await db('jobs').whereIn('id', jobIds).delete();
    }
    await db.destroy();
  });

  async function insertJob(row: {
    status: 'active' | 'paused' | 'closed';
    title?: string;
    department?: string;
    closing_date?: ReturnType<KnexType['raw']> | Date | null;
  }) {
    const id = randomUUID();
    jobIds.push(id);
    await db('jobs').insert({
      id,
      title: row.title ?? `Job ${row.status} ${id.slice(0, 8)}`,
      description: 'Integration test job — jobs.close-and-list.integration.test.ts',
      status: row.status,
      department: row.department ?? 'QA',
      location: 'Remote',
      match_threshold: 60,
      closing_date: row.closing_date ?? null,
    });
    return id;
  }

  it('listJobsService returns active, paused, and closed jobs together', async () => {
    const idActive = await insertJob({ status: 'active', title: 'ListMix Active' });
    const idPaused = await insertJob({ status: 'paused', title: 'ListMix Paused' });
    const idClosed = await insertJob({ status: 'closed', title: 'ListMix Closed' });

    const list = await listJobsService(db);
    const ids = new Set(list.map((j: { id: string }) => j.id));

    expect(ids.has(idActive)).toBe(true);
    expect(ids.has(idPaused)).toBe(true);
    expect(ids.has(idClosed)).toBe(true);

    const byId = Object.fromEntries(list.map((j: { id: string; status: string }) => [j.id, j.status]));
    expect(byId[idActive]).toBe('active');
    expect(byId[idPaused]).toBe('paused');
    expect(byId[idClosed]).toBe('closed');
  });

  it('closeJobService persists status closed for an active job', async () => {
    const id = await insertJob({ status: 'active', title: 'ToClose Active' });
    await closeJobService(db, id);

    const row = await db('jobs').where({ id }).first();
    expect(row?.status).toBe('closed');
  });

  it('after close, listJobsService still returns the job as closed (recruiter visibility)', async () => {
    const id = await insertJob({ status: 'active', title: 'CloseThenList' });
    await closeJobService(db, id);

    const list = await listJobsService(db);
    const found = list.find((j: { id: string }) => j.id === id);
    expect(found).toBeDefined();
    expect(found?.status).toBe('closed');
  });

  it('closeJobService is idempotent on an already-closed job', async () => {
    const id = await insertJob({ status: 'closed', title: 'Already Closed' });
    await expect(closeJobService(db, id)).resolves.toBeUndefined();

    const row = await db('jobs').where({ id }).first();
    expect(row?.status).toBe('closed');
  });

  it('closeJobService moves a paused job to closed', async () => {
    const id = await insertJob({ status: 'paused', title: 'Paused To Close' });
    await closeJobService(db, id);

    const row = await db('jobs').where({ id }).first();
    expect(row?.status).toBe('closed');
  });

  it('listJobsService auto-closes expired active jobs (closing_date <= now) before listing', async () => {
    const id = await insertJob({
      status: 'active',
      title: 'AutoClose Expired',
      closing_date: db.raw("NOW() - interval '2 days'"),
    });

    await listJobsService(db);

    const row = await db('jobs').where({ id }).first();
    expect(row?.status).toBe('closed');
  });

  it('listJobsService leaves active jobs with future closing_date unchanged', async () => {
    const id = await insertJob({
      status: 'active',
      title: 'AutoClose Future',
      closing_date: db.raw("NOW() + interval '30 days'"),
    });

    await listJobsService(db);

    const row = await db('jobs').where({ id }).first();
    expect(row?.status).toBe('active');
  });

  it('listJobsService includes a job that was auto-closed in the same list call', async () => {
    const id = await insertJob({
      status: 'active',
      title: 'AutoClose InList',
      closing_date: db.raw("NOW() - interval '1 hour'"),
    });

    const list = await listJobsService(db);
    const found = list.find((j: { id: string }) => j.id === id);
    expect(found?.status).toBe('closed');
  });

  it('getJobFiltersService includes departments from closed jobs (filter dropdown parity)', async () => {
    await insertJob({ status: 'closed', title: 'ClosedDeptProbe', department: 'ZetaDeptOnly' });
    const filters = await getJobFiltersService(db);
    expect(filters.departments).toContain('ZetaDeptOnly');
  });
});
