import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, type ClientConfig } from 'pg';

type DbName = 'talentbridge_master' | 'tenant_navsan';

const __dirname = dirname(fileURLToPath(import.meta.url));

const MASTER_DB: DbName = 'talentbridge_master';
const TENANT_DB: DbName = 'tenant_navsan';

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const config = {
  host: requireEnv('MASTER_DB_HOST'),
  port: Number(process.env.MASTER_DB_PORT || 5432),
  user: requireEnv('MASTER_DB_USER'),
  password: requireEnv('MASTER_DB_PASSWORD'),
  ssl: process.env.MASTER_DB_SSL !== 'false',
};

function assertProvisioningAllowed() {
  if (process.env.PROVISION_DEV_DATABASE !== 'true' && !process.argv.includes('--confirm-dev')) {
    throw new Error('Refusing to provision databases. Set PROVISION_DEV_DATABASE=true or pass --confirm-dev to run this dev-only command.');
  }
}

function assertSafeDatabaseName(name: string) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(`Unsafe database name: ${name}`);
  }
}

function quoteIdentifier(name: string) {
  assertSafeDatabaseName(name);
  return `"${name}"`;
}

function clientConfig(database: string): ClientConfig {
  return {
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database,
    ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
  };
}

async function withClient<T>(database: string, run: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client(clientConfig(database));
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

async function ensureDatabase(name: DbName) {
  await withClient('postgres', async (client) => {
    const existing = await client.query('select 1 from pg_database where datname = $1', [name]);
    if (existing.rowCount) {
      console.log(`[db] ${name} already exists`);
      return;
    }

    console.log(`[db] creating ${name}`);
    await client.query(`CREATE DATABASE ${quoteIdentifier(name)}`);
  });
}

async function applySchema(database: DbName, schemaFile: string) {
  const schemaSql = await readFile(resolve(__dirname, schemaFile), 'utf8');

  await withClient(database, async (client) => {
    console.log(`[db] applying schema to ${database}`);
    await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
    await client.query(schemaSql);
  });
}

async function seedMaster() {
  await withClient(MASTER_DB, async (client) => {
    console.log('[db] seeding master registry');

    const tenant = await client.query<{ id: string }>(
      `
        INSERT INTO tenants (name, subdomain, db_name, plan, status)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (subdomain) DO UPDATE
        SET name = EXCLUDED.name,
            db_name = EXCLUDED.db_name,
            plan = EXCLUDED.plan,
            status = EXCLUDED.status
        RETURNING id
      `,
      ['Navsan Corp', 'navsan', TENANT_DB, 'enterprise', 'active'],
    );

    const tenantId = tenant.rows[0]?.id;
    if (!tenantId) throw new Error('Navsan tenant row was not returned');

    await client.query(
      `
        INSERT INTO tenant_branding (tenant_id, primary_color, secondary_color)
        VALUES ($1, $2, $3)
        ON CONFLICT (tenant_id) DO UPDATE
        SET primary_color = EXCLUDED.primary_color,
            secondary_color = EXCLUDED.secondary_color
      `,
      [tenantId, '#f97316', '#0f766e'],
    );

    await client.query(
      `
        INSERT INTO tenant_billing (tenant_id, plan_type, billing_cycle, amount, currency)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (tenant_id) DO UPDATE
        SET plan_type = EXCLUDED.plan_type,
            billing_cycle = EXCLUDED.billing_cycle,
            amount = EXCLUDED.amount,
            currency = EXCLUDED.currency
      `,
      [tenantId, 'enterprise', 'monthly', 0, 'USD'],
    );

    await client.query(
      `
        INSERT INTO super_admins (email, name, role)
        VALUES ($1, $2, $3)
        ON CONFLICT (email) DO UPDATE
        SET name = EXCLUDED.name,
            role = EXCLUDED.role
      `,
      ['platform.admin@talentbridge.local', 'Platform Admin', 'super_admin'],
    );
  });
}

async function seedTenant() {
  await withClient(TENANT_DB, async (client) => {
    console.log('[db] seeding tenant workspace');

    await client.query(
      `
        INSERT INTO users (id, email, name, role, is_active)
        VALUES ($1, $2, $3, $4, true)
        ON CONFLICT (email) DO UPDATE
        SET name = EXCLUDED.name,
            role = EXCLUDED.role,
            is_active = true
      `,
      ['33333333-3333-3333-3333-333333333331', 'admin@navsan.com', 'Navsan Admin', 'recruiter'],
    );

    const existingJobs = await client.query<{ count: string }>('select count(*)::text as count from jobs');
    if (Number(existingJobs.rows[0]?.count ?? 0) > 0) {
      console.log('[db] tenant already has jobs; skipping demo job seed');
      return;
    }

    await client.query(
      `
        INSERT INTO jobs (
          title,
          description,
          requirements,
          department,
          location,
          status,
          match_threshold,
          created_by,
          opening_date,
          closing_date,
          work_type,
          employment_type,
          required_experience_years,
          skill_requirement_level,
          job_metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)
      `,
      [
        'Senior Backend Engineer',
        'Own backend services for a multi-tenant hiring workflow platform. Build reliable APIs, integrate queues, and improve candidate screening operations.',
        'Python, FastAPI, PostgreSQL, Docker, REST APIs',
        'Platform Engineering',
        'Remote',
        'active',
        75,
        '33333333-3333-3333-3333-333333333331',
        '2026-05-01',
        '2026-05-31',
        'Remote',
        'Full-time',
        5,
        'flexible',
        JSON.stringify({
          salary_range: { min: 80000, max: 120000, currency: 'USD' },
          core_skills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'REST APIs'],
          evaluation_criteria: {
            technical_skills: 9,
            communication: 7,
            cultural_fit: 6,
            domain_knowledge_experience: 8,
          },
          red_flags: {
            predefined: ['missing_core_skills', 'no_relevant_experience', 'salary_mismatch'],
            custom: ['Only worked in frontend roles', 'No production API ownership'],
          },
          nice_to_have: {
            predefined: ['startup_experience', 'published_work'],
            custom: ['Kubernetes experience', 'Open-source backend contributions'],
          },
          onboarding_training: 'short_ramp',
          candidate_expectation: 'Can take ownership, reason clearly, and work independently without constant guidance.',
        }),
      ],
    );
  });
}

async function main() {
  assertProvisioningAllowed();

  await ensureDatabase(MASTER_DB);
  await ensureDatabase(TENANT_DB);
  await applySchema(MASTER_DB, 'master/schema.sql');
  await applySchema(TENANT_DB, 'tenant/schema.sql');
  await seedMaster();
  await seedTenant();

  console.log('[db] dev provisioning complete');
}

main().catch((error) => {
  console.error('[db] dev provisioning failed');
  console.error(error);
  process.exit(1);
});
