import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('tenant_branding', (table) => {
    table.text('website_url');
    table.text('linkedin_url');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('tenant_branding', (table) => {
    table.dropColumn('website_url');
    table.dropColumn('linkedin_url');
  });
}
