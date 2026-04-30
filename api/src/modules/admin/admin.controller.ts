import { FastifyRequest, FastifyReply } from 'fastify';
import { db as masterDb } from '../../db/knex.js';
import { getTenantDb } from '../../db/getTenantDb.js';
import fs from 'fs';
import path from 'path';

export async function createTenantController(
  request: FastifyRequest<{ Body: { name: string; subdomain: string; db_name: string; plan: string } }>,
  reply: FastifyReply
) {
  // Only super_admin can create tenants
  if (request.user?.role !== 'super_admin') {
    return reply.status(403).send({ error: 'Forbidden: Super Admin access required' });
  }

  const { name, subdomain, db_name, plan } = request.body;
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
    const sanitizedDbName = db_name.replace(/[^a-zA-Z0-9_]/g, '');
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

    request.log.info({ step: 'tenant_created', tenant_id: tenant.id, db_name: sanitizedDbName });

    return reply.status(201).send({ message: 'Tenant successfully provisioned', tenant });
  } catch (error: any) {
    request.log.error(error, `Failed to provision tenant DB ${db_name}`);
    return reply.status(500).send({ error: 'Failed to provision infrastructure', details: error.message });
  }
}
