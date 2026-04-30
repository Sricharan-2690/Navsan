import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // 1. Job Question Pools — one row per job, all questions stored as JSONB array
  await knex.schema.createTable('job_question_pools', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('job_id').unique().references('id').inTable('jobs').onDelete('CASCADE');
    table.jsonb('questions').notNullable().defaultTo('[]');
    // questions structure:
    // [
    //   {
    //     "qid": "uuid",
    //     "skill_name": "Node.js",
    //     "difficulty": "Advanced",
    //     "question_text": "Explain the event loop...",
    //     "expected_keywords": ["non-blocking", "libuv", "call stack"]
    //   }
    // ]
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // 2. Application Transcripts — one row per application, all 5 picked Q&As in JSONB array
  await knex.schema.createTable('application_transcripts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('application_id').unique().references('id').inTable('applications').onDelete('CASCADE');
    table.jsonb('questions').notNullable().defaultTo('[]');
    // questions structure:
    // [
    //   {
    //     "qid": "uuid",
    //     "skill_name": "Node.js",
    //     "difficulty": "Advanced",
    //     "question_text": "Explain the event loop...",
    //     "candidate_answer_transcript": "Pending Azure STT"
    //   }
    // ]
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // Indexes
  await knex.schema.table('job_question_pools', (table) => {
    table.index(['job_id'], 'idx_job_question_pools_job_id');
  });

  await knex.schema.table('application_transcripts', (table) => {
    table.index(['application_id'], 'idx_application_transcripts_application_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('application_transcripts');
  await knex.schema.dropTableIfExists('job_question_pools');
}
