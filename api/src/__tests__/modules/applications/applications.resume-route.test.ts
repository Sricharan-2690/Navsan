import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { applicationsRoutes } from '../../../modules/applications/applications.routes.js';

const VALID_APPLICATION_ID = '66666666-6666-6666-6666-666666666669';

/**
 * Route-level contract for GET /applications/:id/resume.
 * Uses Fastify inject — no Postgres required; validation runs before preHandlers.
 */
describe('GET /applications/:id/resume — param validation', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = Fastify({ logger: false });
    await app.register(applicationsRoutes, { prefix: '/v1' });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 400 for legacy blob_url placeholders (negative)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/applications/blob_url_9/resume',
    });

    expect(response.statusCode).toBe(400);
    expect(response.body).toMatch(/id|uuid/i);
  });

  it('returns 400 for other non-UUID ids (negative)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/applications/not-a-uuid/resume',
    });

    expect(response.statusCode).toBe(400);
  });

  it('does not return 500 for malformed ids — schema rejects before DB (negative)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/applications/blob_url_9/resume',
    });

    expect(response.statusCode).not.toBe(500);
  });

  it('passes UUID schema then fails on missing tenant header, not param validation (positive)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/v1/applications/${VALID_APPLICATION_ID}/resume`,
    });

    // Tenant middleware runs after validation; missing x-tenant-id is our 400, not Ajv params.
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: 'Missing x-tenant-id header' });
  });
});
