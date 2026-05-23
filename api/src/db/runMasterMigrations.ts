import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readdir } from 'node:fs/promises';
import { db } from './knex.js';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = resolve(here, './tenant/migrations');
const migrationExt = import.meta.url.endsWith('.js') ? 'js' : 'ts';
const ALREADY_PRESENT_CODES = new Set(['42P07', '42701', '42710', '42P16']);

// Re-extension knex_migrations entries to match the loader; avoids "corrupt directory" on .ts/.js drift.
async function normalizeMigrationTracker(): Promise<void> {
  const hasTracker = await db.schema.hasTable('knex_migrations');
  if (!hasTracker) return;
  const otherExt = migrationExt === 'js' ? 'ts' : 'js';
  const { rowCount } = await db.raw(
    `UPDATE knex_migrations SET name = LEFT(name, LENGTH(name) - ?) || ? WHERE name LIKE ?`,
    [otherExt.length + 1, `.${migrationExt}`, `%.${otherExt}`],
  );
  if (rowCount && rowCount > 0) {
    console.log(`Normalized ${rowCount} tracker entry(ies) from .${otherExt} to .${migrationExt}.`);
  }
}

// Seeds tracker for DBs bootstrapped from schema.sql; marks already-applied migrations and runs the rest.
async function bootstrapTrackerIfNeeded(): Promise<void> {
  const hasTracker = await db.schema.hasTable('knex_migrations');
  if (!hasTracker) return;
  const result = await db('knex_migrations').count<{ count: string }[]>('* as count');
  if (Number(result[0].count) > 0) return;
  const hasTenants = await db.schema.hasTable('tenants');
  if (!hasTenants) return;

  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith(`.${migrationExt}`))
    .sort();
  if (files.length === 0) return;

  console.log(`Bootstrapping empty tracker against existing schema (${files.length} migration(s))...`);
  let applied = 0;
  let marked = 0;
  for (const file of files) {
    const migration = await import(pathToFileURL(resolve(migrationsDir, file)).href);
    try {
      await db.transaction(async (trx) => {
        await migration.up(trx);
        await trx('knex_migrations').insert({ name: file, batch: 1, migration_time: new Date() });
      });
      applied++;
      console.log(`  applied  ${file}`);
    } catch (err: any) {
      if (ALREADY_PRESENT_CODES.has(err?.code)) {
        await db('knex_migrations').insert({ name: file, batch: 1, migration_time: new Date() });
        marked++;
        console.log(`  marked   ${file} (effects already in schema)`);
      } else {
        throw err;
      }
    }
  }
  console.log(`Bootstrap done: ${applied} applied, ${marked} marked.`);
}

async function runMasterMigrations() {
  console.log('Running master DB migrations...');
  try {
    await normalizeMigrationTracker();
    await bootstrapTrackerIfNeeded();
    const [batchNo, files] = await db.migrate.latest({
      directory: migrationsDir,
      loadExtensions: [`.${migrationExt}`],
    });
    if (files.length === 0) {
      console.log('Master DB already up to date.');
    } else {
      console.log(`Applied batch ${batchNo}: ${files.length} migration(s).`);
      for (const f of files) console.log(`  ${f}`);
    }
    await db.destroy();
    process.exit(0);
  } catch (err) {
    console.error('Master migration failed:', err);
    try { await db.destroy(); } catch (_) {}
    process.exit(1);
  }
}

runMasterMigrations();
