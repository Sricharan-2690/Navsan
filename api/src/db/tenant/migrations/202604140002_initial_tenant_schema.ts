import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // 1. Users
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('email').unique().notNullable();
    table.string('name').notNullable();
    table.string('role', 50).notNullable();
    table.boolean('is_active').defaultTo(true);
    table.timestamp('last_login');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 2. Jobs
  await knex.schema.createTable('jobs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('title').notNullable();
    table.text('description').notNullable();
    table.text('requirements');
    table.string('department', 100);
    table.string('location');
    table.string('status', 20).defaultTo('active');
    table.integer('match_threshold').defaultTo(60);
    table.uuid('created_by').references('id').inTable('users');
    table.timestamps(true, true);
  });

  // 3. Candidates
  await knex.schema.createTable('candidates', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.string('email').unique().notNullable();
    table.string('phone', 50);
    table.boolean('consent_flag').notNullable().defaultTo(false);
    table.timestamp('consent_timestamp');
    table.specificType('consent_ip_address', 'inet');
    table.string('consent_notice_version', 20);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 4. Applications
  await knex.schema.createTable('applications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('candidate_id').references('id').inTable('candidates').onDelete('CASCADE');
    table.uuid('job_id').references('id').inTable('jobs').onDelete('CASCADE');
    table.string('status', 30).notNullable().defaultTo('submitted');
    table.text('resume_blob_url');
    table.text('audio_blob_url');
    table.jsonb('form_data');
    table.integer('stage').defaultTo(1);
    table.integer('stage1_score');
    table.timestamp('submitted_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.unique(['candidate_id', 'job_id']);
  });

  // 5. AI Reports
  await knex.schema.createTable('ai_reports', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('application_id').unique().references('id').inTable('applications').onDelete('CASCADE');
    table.integer('overall_score');
    table.decimal('jd_match_score', 5, 4);
    table.decimal('risk_score', 5, 4);
    table.text('gate_decision');          // RUN_LLM or SKIP_LLM
    table.text('pipeline_status');        // AGENTSTATUS.OK etc
    table.text('final_recommendation');   // proceed, decline, etc
    table.string('confidence_level', 20);
    table.jsonb('combined_report').notNullable();
    table.jsonb('timing_metadata');
    table.jsonb('raw_output');
    table.integer('processing_time_ms');
    table.string('llm_provider', 50);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 6. AI Agent Results
  await knex.schema.createTable('ai_agent_results', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('report_id').references('id').inTable('ai_reports').onDelete('CASCADE');
    table.string('agent_name', 50).notNullable();
    table.string('agent_version', 20).defaultTo('1.0');
    table.jsonb('result').notNullable();
    table.integer('score');
    table.text('reasoning_chain');
    table.integer('confidence_score');
    table.jsonb('llm_metadata');
    table.integer('processing_time_ms');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 7. Recruiter Actions
  await knex.schema.createTable('recruiter_actions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('application_id').references('id').inTable('applications');
    table.uuid('user_id').references('id').inTable('users');
    table.string('action', 30).notNullable();
    table.text('reason');
    table.string('previous_status', 30);
    table.string('new_status', 30);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 8. Notifications
  await knex.schema.createTable('notifications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('recipient_email').notNullable();
    table.string('type', 50).notNullable();
    table.string('subject');
    table.string('status', 20).defaultTo('pending');
    table.timestamp('sent_at');
    table.text('error_message');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // Indexes
  await knex.schema.table('applications', (table) => {
    table.index(['job_id'], 'idx_applications_job_id');
    table.index(['candidate_id'], 'idx_applications_candidate_id');
    table.index(['status'], 'idx_applications_status');
  });

  await knex.schema.table('ai_reports', (table) => {
    table.index(['application_id'], 'idx_ai_reports_application_id');
  });

  await knex.schema.table('ai_agent_results', (table) => {
    table.index(['report_id'], 'idx_ai_agent_results_report_id');
  });

  await knex.schema.table('recruiter_actions', (table) => {
    table.index(['application_id'], 'idx_recruiter_actions_application_id');
  });

  await knex.schema.table('candidates', (table) => {
    table.index(['email'], 'idx_candidates_email');
  });

  await knex.schema.table('jobs', (table) => {
    table.index(['status'], 'idx_jobs_status');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('notifications');
  await knex.schema.dropTableIfExists('recruiter_actions');
  await knex.schema.dropTableIfExists('ai_agent_results');
  await knex.schema.dropTableIfExists('ai_reports');
  await knex.schema.dropTableIfExists('applications');
  await knex.schema.dropTableIfExists('candidates');
  await knex.schema.dropTableIfExists('jobs');
  await knex.schema.dropTableIfExists('users');
}
