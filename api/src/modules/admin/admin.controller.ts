import { FastifyRequest, FastifyReply } from 'fastify';
import { db as masterDb } from '../../db/knex.js';
import { getTenantDb } from '../../db/getTenantDb.js';
import fs from 'fs';
import path from 'path';

type CreateTenantBody = {
  name: string;
  subdomain: string;
  db_name: string;
  plan: string;
  primary_color?: string;
  secondary_color?: string;
  logo_url?: string;
  favicon_url?: string;
  website_url?: string;
  linkedin_url?: string;
};

function assertSuperAdmin(request: FastifyRequest, reply: FastifyReply): boolean {
  if (request.user?.role !== 'super_admin') {
    reply.status(403).send({ error: 'Forbidden: Super Admin access required' });
    return false;
  }
  return true;
}

function normalizeSubdomain(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

function normalizeDbName(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

export async function listTenantsController(request: FastifyRequest, reply: FastifyReply) {
  if (!assertSuperAdmin(request, reply)) return;

  const tenants = await masterDb('tenants')
    .leftJoin('tenant_branding', 'tenants.id', 'tenant_branding.tenant_id')
    .leftJoin('tenant_billing', 'tenants.id', 'tenant_billing.tenant_id')
    .select(
      'tenants.id',
      'tenants.name',
      'tenants.subdomain',
      'tenants.db_name',
      'tenants.plan',
      'tenants.status',
      'tenants.created_at',
      'tenants.updated_at',
      'tenant_branding.logo_url',
      'tenant_branding.primary_color',
      'tenant_branding.secondary_color',
      'tenant_branding.favicon_url',
      'tenant_branding.website_url',
      'tenant_branding.linkedin_url',
      'tenant_billing.plan_type',
      'tenant_billing.billing_cycle',
      'tenant_billing.amount',
      'tenant_billing.currency',
      'tenant_billing.next_billing_date',
    )
    .orderBy('tenants.created_at', 'desc');

  return reply.send({ tenants });
}

export async function createTenantController(
  request: FastifyRequest<{ Body: CreateTenantBody }>,
  reply: FastifyReply
) {
  if (!assertSuperAdmin(request, reply)) return;

  const { name, plan } = request.body;
  const subdomain = normalizeSubdomain(request.body.subdomain || '');
  const db_name = normalizeDbName(request.body.db_name || '');
  if (!name || !subdomain || !db_name || !plan) {
    return reply.status(400).send({ error: 'Missing required tenant fields' });
  }

  try {
    // 1. Ensure tenant doesn't exist
    const existing = await masterDb('tenants').where({ subdomain }).orWhere({ db_name }).first();
    if (existing) {
      return reply.status(409).send({ error: 'Tenant with this subdomain or db_name already exists' });
    }

    // 2. Create physical Postgres Database on the Flexible Server
    // Node-pg / Knex doesn't allow prepared statements for CREATE DATABASE (it throws syntax errors),
    // so we must use a strictly sanitized raw string.
    const sanitizedDbName = normalizeDbName(db_name);
    if (!sanitizedDbName) {
      return reply.status(400).send({ error: 'Invalid tenant database name' });
    }
    await masterDb.raw(`CREATE DATABASE ${sanitizedDbName}`);

    // 3. Connect to new tenant DB
    const newTenantDb = getTenantDb(sanitizedDbName);

    // 4. Run tenant schema migrations
    // Adjusted path assuming dist/modules/admin or src/modules/admin relative to src/db
    const schemaPath = path.resolve(process.cwd(), 'src/db/tenant/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await newTenantDb.raw(schemaSql);

    // 5. Insert into master DB
    const [tenant] = await masterDb('tenants').insert({
      name,
      subdomain,
      db_name: sanitizedDbName,
      plan,
      status: 'active'
    }).returning('*');

    await masterDb('tenant_billing').insert({
      tenant_id: tenant.id,
      plan_type: plan,
      billing_cycle: 'monthly',
      amount: plan === 'enterprise' ? 1000 : 99 
    });

    await masterDb('tenant_branding').insert({
      tenant_id: tenant.id,
      logo_url: request.body.logo_url || null,
      primary_color: request.body.primary_color || '#f97316',
      secondary_color: request.body.secondary_color || '#0f172a',
      favicon_url: request.body.favicon_url || null,
      website_url: request.body.website_url || null,
      linkedin_url: request.body.linkedin_url || null,
    });

    request.log.info({ step: 'tenant_created', tenant_id: tenant.id, db_name: sanitizedDbName });

    return reply.status(201).send({ message: 'Tenant successfully provisioned', tenant });
  } catch (error: any) {
    request.log.error(error, `Failed to provision tenant DB ${db_name}`);
    return reply.status(500).send({ error: 'Failed to provision infrastructure', details: error.message });
  }
}
