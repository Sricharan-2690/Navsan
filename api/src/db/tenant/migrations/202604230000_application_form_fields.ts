import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Update Candidates
  await knex.schema.alterTable('candidates', (table) => {
    table.string('preferred_name');
    table.string('current_city');
    table.string('relocation_status', 50); // yes, no, open to discuss
    table.text('linkedin_url');
    table.text('portfolio_url');
    table.string('gender_identity', 100);
    table.string('disability_status', 100);
    table.string('veteran_status', 100);
    table.boolean('future_opportunities_consent').defaultTo(false);
  });

  // Update Applications
  await knex.schema.alterTable('applications', (table) => {
    table.decimal('years_of_experience', 4, 1);
    table.string('current_role');
    table.string('highest_qualification', 100);
    table.string('notice_period', 100);
    table.date('earliest_start_date');
    table.decimal('expected_ctc', 12, 2);
    table.decimal('current_ctc', 12, 2);
    table.boolean('work_auth_status');
    table.boolean('visa_sponsorship_needed');
    table.boolean('has_relative');
    table.text('relative_details');
    table.boolean('has_non_compete');
    table.text('non_compete_details');
    table.boolean('other_conflict');
    table.text('other_conflict_details');
    table.boolean('data_processing_consent').defaultTo(false);
    table.boolean('accuracy_declaration').defaultTo(false);
    table.boolean('privacy_notice_seen').defaultTo(false);
    table.timestamp('privacy_notice_seen_at');
    table.jsonb('skills');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('applications', (table) => {
    table.dropColumns(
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
      'accuracy_declaration'
    );
  });

  await knex.schema.alterTable('candidates', (table) => {
    table.dropColumns(
      'preferred_name',
      'current_city',
      'relocation_status',
      'linkedin_url',
      'portfolio_url',
      'gender_identity',
      'disability_status',
      'veteran_status',
      'future_opportunities_consent'
    );
  });
}
