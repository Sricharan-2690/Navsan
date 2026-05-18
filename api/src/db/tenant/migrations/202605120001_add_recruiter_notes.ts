import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.table('applications', (table) => {
    table.text('recruiter_notes');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.table('applications', (table) => {
    table.dropColumn('recruiter_notes');
  });
}
