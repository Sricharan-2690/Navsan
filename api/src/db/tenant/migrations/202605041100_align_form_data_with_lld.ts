import type { Knex } from 'knex';

const CANDIDATE_COLUMNS_TO_DROP = [
  'preferred_name',
  'current_city',
  'relocation_status',
  'linkedin_url',
  'portfolio_url',
  'gender_identity',
  'disability_status',
  'veteran_status',
  'future_opportunities_consent',
];

const APPLICATION_COLUMNS_TO_DROP = [
  'years_of_experience',
  'current_role',
  'highest_qualification',
  'notice_period',
  'earliest_start_date',
  'expected_ctc',
  'current_ctc',
  'work_auth_status',
  'visa_sponsorship_needed',
  'has_relative',
  'relative_details',
  'has_non_compete',
  'non_compete_details',
  'other_conflict',
  'other_conflict_details',
  'data_processing_consent',
  'accuracy_declaration',
  'privacy_notice_seen',
  'privacy_notice_seen_at',
  'skills',
];

export async function up(knex: Knex): Promise<void> {
  // Quote identifiers because some column names (e.g. current_role) collide
  // with Postgres reserved keywords.
  for (const col of CANDIDATE_COLUMNS_TO_DROP) {
    await knex.raw(`ALTER TABLE candidates DROP COLUMN IF EXISTS "${col}"`);
  }
  for (const col of APPLICATION_COLUMNS_TO_DROP) {
    await knex.raw(`ALTER TABLE applications DROP COLUMN IF EXISTS "${col}"`);
  }
}

export async function down(_knex: Knex): Promise<void> {
  // Forward-only: re-adding the columns would violate the LLD-aligned schema.
}
