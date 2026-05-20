import { describe, it, expect, vi } from 'vitest';
import { FastifyRequest, FastifyReply } from 'fastify';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { db } from '../../db/knex.js';

// Mock the getTenantDb function
vi.mock('../../db/getTenantDb.js', () => ({
  getTenantDb: vi.fn().mockReturnValue({}),
}));

// Mock the knex db
vi.mock('../../db/knex.js', () => {
  const mKnex = {
    leftJoin: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    first: vi.fn(),
  };
  // knex function is itself callable
  const dbMock = vi.fn(() => mKnex) as any;
  dbMock.leftJoin = mKnex.leftJoin;
  dbMock.where = mKnex.where;
  dbMock.select = mKnex.select;
  dbMock.first = mKnex.first;
  return { db: dbMock };
});

describe('tenantContextMiddleware', () => {
  it('returns 400 if x-tenant-id is missing', async () => {
    const req = { headers: {} } as FastifyRequest;
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    await tenantContextMiddleware(req, reply);

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith({ error: 'Missing x-tenant-id header' });
  });

  it('attaches website_url and linkedin_url to request.tenant', async () => {
    const req = { headers: { 'x-tenant-id': 'acme' } } as unknown as FastifyRequest;
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    // Mock DB result
    const mockTenant = {
      id: 'tenant-123',
      name: 'Acme Corp',
      subdomain: 'acme',
      db_name: 'tenant_acme',
      logo_url: 'https://acme.com/logo.png',
      primary_color: '#000000',
      secondary_color: '#ffffff',
      custom_css: null,
      favicon_url: null,
      website_url: 'https://acme.com',
      linkedin_url: 'https://linkedin.com/company/acme'
    };

    ((db as any)().first as any).mockResolvedValueOnce(mockTenant);

    await tenantContextMiddleware(req, reply);

    // It shouldn't have replied with an error
    expect(status).not.toHaveBeenCalled();

    // Verify tenant object is attached
    expect((req as any).tenant).toBeDefined();
    expect((req as any).tenant.branding.website_url).toBe('https://acme.com');
    expect((req as any).tenant.branding.linkedin_url).toBe('https://linkedin.com/company/acme');
  });
  
  it('handles null website_url and linkedin_url gracefully', async () => {
    const req = { headers: { 'x-tenant-id': 'acme' } } as unknown as FastifyRequest;
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    // Mock DB result with missing links
    const mockTenant = {
      id: 'tenant-123',
      name: 'Acme Corp',
      subdomain: 'acme',
      db_name: 'tenant_acme',
      logo_url: null,
      primary_color: '#000000',
      secondary_color: '#ffffff',
      custom_css: null,
      favicon_url: null,
      website_url: null,
      linkedin_url: null
    };

    ((db as any)().first as any).mockResolvedValueOnce(mockTenant);

    await tenantContextMiddleware(req, reply);

    // Verify tenant object is attached with null values
    expect((req as any).tenant.branding.website_url).toBeNull();
    expect((req as any).tenant.branding.linkedin_url).toBeNull();
  });
});
