import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Safe zero-downtime migration for adding foreign keys in Postgres:
  // 1. Add the column without the constraint first.
  await knex.raw(`
    ALTER TABLE jobs
      ADD COLUMN IF NOT EXISTS hiring_manager_id UUID;
  `);

  // 2. Add the constraint as NOT VALID so it doesn't heavily lock the table to scan existing rows.
  await knex.raw(`
    ALTER TABLE jobs
      ADD CONSTRAINT fk_jobs_hiring_manager
      FOREIGN KEY (hiring_manager_id) REFERENCES users(id)
      NOT VALID;
  `);

  // 3. Validate the constraint safely (does not acquire ACCESS EXCLUSIVE lock).
  await knex.raw(`
    ALTER TABLE jobs VALIDATE CONSTRAINT fk_jobs_hiring_manager;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE jobs DROP CONSTRAINT IF EXISTS fk_jobs_hiring_manager;
  `);
  await knex.raw(`
    ALTER TABLE jobs DROP COLUMN IF EXISTS hiring_manager_id;
  `);
}
