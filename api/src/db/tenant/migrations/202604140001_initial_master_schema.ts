import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // 1. Tenants registry
  await knex.schema.createTable('tenants', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.string('subdomain', 100).unique().notNullable();
    table.string('db_name', 100).unique().notNullable();
    table.string('plan', 50).notNullable().defaultTo('standard');
    table.string('status', 20).notNullable().defaultTo('active');
    table.timestamps(true, true);
  });

  // 2. Tenant branding
  await knex.schema.createTable('tenant_branding', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').unique().references('id').inTable('tenants').onDelete('CASCADE');
    table.text('logo_url');
    table.string('primary_color', 7);
    table.string('secondary_color', 7);
    table.text('custom_css');
    table.text('favicon_url');
  });

  // 3. Tenant billing
  await knex.schema.createTable('tenant_billing', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('tenant_id').unique().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('plan_type', 50).notNullable();
    table.string('billing_cycle', 20).notNullable();
    table.decimal('amount', 10, 2);
    table.string('currency', 3).defaultTo('USD');
    table.date('next_billing_date');
  });

  // 4. Super admins
  await knex.schema.createTable('super_admins', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('email').unique().notNullable();
    table.string('name').notNullable();
    table.string('role', 50).defaultTo('super_admin');
    table.timestamp('last_login');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('super_admins');
  await knex.schema.dropTableIfExists('tenant_billing');
  await knex.schema.dropTableIfExists('tenant_branding');
  await knex.schema.dropTableIfExists('tenants');
}
