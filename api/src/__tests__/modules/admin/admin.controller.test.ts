import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FastifyRequest, FastifyReply } from 'fastify';
import { createTenantController } from '../../../modules/admin/admin.controller.js';
import { db } from '../../../db/knex.js';
import fs from 'fs';

// Mock getTenantDb
vi.mock('../../../db/getTenantDb.js', () => ({
  getTenantDb: vi.fn().mockReturnValue({
    raw: vi.fn().mockResolvedValue({}),
  }),
}));

// Mock fs
vi.mock('fs', () => ({
  default: {
    readFileSync: vi.fn().mockReturnValue('mock schema sql'),
  },
}));

// Mock db
vi.mock('../../../db/knex.js', () => {
  const mKnex = {
    where: vi.fn().mockReturnThis(),
    orWhere: vi.fn().mockReturnThis(),
    first: vi.fn(),
    raw: vi.fn(),
    insert: vi.fn().mockReturnThis(),
    returning: vi.fn(),
  };
  const dbMock = vi.fn(() => mKnex) as any;
  dbMock.where = mKnex.where;
  dbMock.orWhere = mKnex.orWhere;
  dbMock.first = mKnex.first;
  dbMock.raw = mKnex.raw;
  dbMock.insert = mKnex.insert;
  dbMock.returning = mKnex.returning;
  return { db: dbMock };
});

describe('admin.controller - createTenantController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts website_url and linkedin_url into tenant_branding when provided', async () => {
    const req = {
      user: { role: 'super_admin' },
      body: {
        name: 'Test Tenant',
        subdomain: 'test-tenant',
        db_name: 'tenant_test',
        plan: 'standard',
        website_url: 'https://test.com',
        linkedin_url: 'https://linkedin.com/company/test'
      },
      log: { info: vi.fn(), error: vi.fn() }
    } as unknown as FastifyRequest<any>;

    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    const mKnex = db('tenants');

    // Mock existing check to return null (tenant doesn't exist)
    (mKnex.first as any).mockResolvedValueOnce(null);
    
    // Mock masterDb.raw for CREATE DATABASE
    ((db as any).raw as any).mockResolvedValueOnce({});

    // Mock tenant insert
    (mKnex.returning as any).mockResolvedValueOnce([{ id: 'mock-tenant-id' }]);

    // Execute
    await createTenantController(req, reply);

    // Verify
    expect(status).toHaveBeenCalledWith(201);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Tenant successfully provisioned'
    }));

    // Verify insert into tenant_branding included the new fields
    expect(mKnex.insert).toHaveBeenCalledWith(expect.objectContaining({
      tenant_id: 'mock-tenant-id',
      website_url: 'https://test.com',
      linkedin_url: 'https://linkedin.com/company/test',
    }));
  });
});
