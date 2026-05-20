import dotenv from 'dotenv';
dotenv.config();

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import Knex, { type Knex as KnexType } from 'knex';
import { randomUUID } from 'node:crypto';
import { applicationsRoutes } from '../../../modules/applications/applications.routes.js';
import { recruiterRoutes } from '../../../modules/recruiter/recruiter.routes.js';

describe('Candidate Escalation Integration Tests (HTTP)', () => {
  let app: FastifyInstance;
  let db: KnexType;
  let testJobId: string;
  let testApplicationId: string;
  let testUserId: string;
  let testTenantId: string;
  const testSubdomain = 'test-tenant';

  beforeAll(async () => {
    try {
      // 1. Setup DB
      db = Knex({
        client: 'pg',
        connection: {
          host: process.env.MASTER_DB_HOST || 'localhost',
          port: Number(process.env.MASTER_DB_PORT) || 5432,
          user: process.env.MASTER_DB_USER || 'postgres',
          password: process.env.MASTER_DB_PASSWORD || 'postgres',
          database: process.env.TEST_DB_NAME || process.env.MASTER_DB_NAME || 'talentbridge_master',
        },
      });

      // 2. Seed minimal data
      testTenantId = randomUUID();

      const [job] = await db('jobs').insert({
        id: randomUUID(),
        title: 'Integration Test Job',
        description: 'Job for testing escalation HTTP',
        status: 'active'
      }).returning('id');
      testJobId = job.id;

      const [user] = await db('users').insert({
        id: randomUUID(),
        email: `recruiter_int_${Date.now()}@talentbridge.io`,
        name: 'Test Recruiter',
        role: 'recruiter'
      }).returning('id');
      testUserId = user.id;

      const [candidate] = await db('candidates').insert({
        id: randomUUID(),
        name: 'Int Tester',
        email: `int_${Date.now()}@example.com`,
        consent_flag: true
      }).returning('id');

      const [application] = await db('applications').insert({
        id: randomUUID(),
        candidate_id: candidate.id,
        job_id: testJobId,
        status: 'review_ready',
        resume_blob_url: 'http://test.com/resume.pdf',
        stage: 2
      }).returning('id');
      testApplicationId = application.id;
    } catch (err) {
      console.error('FAILED BEFORE ALL:', err);
      throw err;
    }

    // 3. Setup Fastify App
    app = Fastify();
    
    // Inject tenant DB and user directly to bypass real database-dependent middleware
    app.addHook('preHandler', async (req, reply) => {
      // Mock tenantContextMiddleware
      const tenantId = req.headers['x-tenant-id'];
      if (!tenantId) {
        return reply.status(400).send({ error: 'Missing x-tenant-id header' });
      }
      if (tenantId === testSubdomain) {
        req.tenantDb = db;
        req.tenant = { id: testTenantId, db_name: 'test-db' } as any;
      } else {
        return reply.status(401).send({ error: 'Invalid or inactive tenant' });
      }

      // Mock authGuard
      const auth = req.headers['authorization'];
      if (!auth || !auth.startsWith('Bearer ')) {
        return reply.status(401).send({ error: 'Missing or invalid Authorization header' });
      }
      if (auth === 'Bearer test') {
        req.user = { id: testUserId, email: 'admin@navsan.com', role: 'recruiter' };
      } else {
        return reply.status(401).send({ error: 'Invalid Token' });
      }
    });

    // Register routes WITHOUT their own preHandlers to avoid double execution or DB lookups
    // We register the controller logic directly or wrap the routes
    app.post('/v1/applications/:id/escalate', async (request, reply) => {
      const { escalateApplicationController } = await import('../../../modules/applications/applications.controller.js');
      return escalateApplicationController(request as any, reply);
    });
  });

  afterAll(async () => {
    await db('recruiter_actions').where({ application_id: testApplicationId }).delete();
    await db('applications').where({ id: testApplicationId }).delete();
    await db('candidates').where({ name: 'Int Tester' }).delete();
    await db('users').where({ id: testUserId }).delete();
    await db('jobs').where({ id: testJobId }).delete();
    await db.destroy();
    await app.close();
  });

  it('POST /v1/applications/:id/escalate - success (201)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/v1/applications/${testApplicationId}/escalate`,
      headers: {
        'x-tenant-id': testSubdomain,
        'authorization': 'Bearer test'
      },
      payload: {
        target: 'Hiring Manager',
        note: 'Solid candidate'
      }
    });

    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.payload);
    expect(body.action).toBe('escalate_to_hm');
    expect(body.reason).toContain('Hiring Manager');
  });

  it('POST /v1/applications/:id/escalate - missing target (400)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/v1/applications/${testApplicationId}/escalate`,
      headers: {
        'x-tenant-id': testSubdomain,
        'authorization': 'Bearer test'
      },
      payload: {
        note: 'Missing target'
      }
    });

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.payload).error).toBe('Escalation target is required');
  });

  it('POST /v1/applications/:id/escalate - invalid state (400)', async () => {
    // 1. Move application to 'shortlisted'
    await db('applications').where({ id: testApplicationId }).update({ status: 'shortlisted' });

    const response = await app.inject({
      method: 'POST',
      url: `/v1/applications/${testApplicationId}/escalate`,
      headers: {
        'x-tenant-id': testSubdomain,
        'authorization': 'Bearer test'
      },
      payload: {
        target: 'HM'
      }
    });

    // Should return 400 because of RecruiterActionError, not 500
    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.payload).error).toMatch(/Cannot apply action "escalate_to_hm"/);
  });

  it('POST /v1/applications/:id/escalate - not found (404)', async () => {
    const fakeId = randomUUID();
    const response = await app.inject({
      method: 'POST',
      url: `/v1/applications/${fakeId}/escalate`,
      headers: {
        'x-tenant-id': testSubdomain,
        'authorization': 'Bearer test'
      },
      payload: {
        target: 'HM'
      }
    });

    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.payload).error).toBe('Application not found');
  });
});
