import { FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../db/knex.js';
import { getTenantDb } from '../db/getTenantDb.js';

export async function tenantContextMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const subdomain = request.headers['x-tenant-id'] as string;

  if (!subdomain) {
    return reply.status(400).send({ error: 'Missing x-tenant-id header' });
  }

  const tenant = await db('tenants as t')
    .leftJoin('tenant_branding as b', 't.id', 'b.tenant_id')
    .where({ 't.subdomain': subdomain, 't.status': 'active' })
    .select(
      't.id', 't.name', 't.subdomain', 't.db_name',
      'b.logo_url', 'b.primary_color', 'b.secondary_color', 'b.custom_css', 'b.favicon_url', 'b.website_url', 'b.linkedin_url'
    )
    .first();

  if (!tenant) {
    return reply.status(401).send({ error: 'Invalid or inactive tenant' });
  }

  request.tenant = {
    id: tenant.id,
    name: tenant.name,
    subdomain: tenant.subdomain,
    db_name: tenant.db_name,
    branding: {
      logo_url: tenant.logo_url,
      primary_color: tenant.primary_color,
      secondary_color: tenant.secondary_color,
      custom_css: tenant.custom_css,
      favicon_url: tenant.favicon_url,
      website_url: tenant.website_url,
      linkedin_url: tenant.linkedin_url,
    }
  };

  request.tenantDb = getTenantDb(tenant.db_name);
}
