import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE applications
      ADD COLUMN IF NOT EXISTS stage1_diagnostics JSONB;
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE applications
      DROP COLUMN IF EXISTS stage1_diagnostics;
  `);
}
