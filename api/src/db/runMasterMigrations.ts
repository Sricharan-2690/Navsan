import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { db } from './knex.js';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = resolve(here, './tenant/migrations');
const migrationExt = import.meta.url.endsWith('.js') ? 'js' : 'ts';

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

async function runMasterMigrations() {
  console.log('Running master DB migrations...');
  try {
    await normalizeMigrationTracker();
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
