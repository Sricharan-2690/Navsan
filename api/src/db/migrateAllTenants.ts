import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Knex } from 'knex';
import { db } from './knex.js';
import { getTenantDb } from './getTenantDb.js';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = resolve(here, './tenant/migrations');
const migrationExt = import.meta.url.endsWith('.js') ? 'js' : 'ts';

// Re-extension knex_migrations entries to match the loader; avoids "corrupt directory" on .ts/.js drift.
async function normalizeMigrationTracker(target: Knex): Promise<void> {
  const hasTracker = await target.schema.hasTable('knex_migrations');
  if (!hasTracker) return;
  const otherExt = migrationExt === 'js' ? 'ts' : 'js';
  await target.raw(
    `UPDATE knex_migrations SET name = LEFT(name, LENGTH(name) - ?) || ? WHERE name LIKE ?`,
    [otherExt.length + 1, `.${migrationExt}`, `%.${otherExt}`],
  );
}

async function migrateAllTenants() {
  console.log('Fetching active tenants from master database...');
  let failed = 0;
  try {
    const tenants = await db('tenants').where({ status: 'active' }).select('subdomain', 'db_name');

    if (tenants.length === 0) {
      console.log('No active tenants found.');
      await db.destroy();
      process.exit(0);
    }

    for (const tenant of tenants) {
      console.log(`\nMigrating tenant: ${tenant.subdomain} (DB: ${tenant.db_name})...`);
      try {
        const tenantDb = getTenantDb(tenant.db_name);
        await normalizeMigrationTracker(tenantDb);
        await tenantDb.migrate.latest({ directory: migrationsDir, loadExtensions: [`.${migrationExt}`] });
        console.log(`  OK ${tenant.subdomain}`);
      } catch (err) {
        failed++;
        console.error(`  FAIL ${tenant.subdomain}:`, err);
      }
    }

    console.log(`\nDone. ${tenants.length - failed}/${tenants.length} tenants migrated successfully.`);
    await db.destroy();
    process.exit(failed === 0 ? 0 : 1);
  } catch (error) {
    console.error('Failed to fetch tenants:', error);
    try {
      await db.destroy();
    } catch (_) {}
    process.exit(1);
  }
}

migrateAllTenants();
