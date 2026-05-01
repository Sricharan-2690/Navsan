import type { Knex } from 'knex';

// EU AI Act traceability columns on ai_agent_results.
//
// reasoning_chain, confidence_score, and llm_metadata were added to the
// initial-schema migration file in a later commit, after some DBs (local dev,
// possibly cloud) had already run that migration. Knex won't re-run an applied
// migration, so those DBs are missing the columns. ALTER ... ADD IF NOT EXISTS
// is idempotent: a fresh DB created via the (now-current) initial migration
// already has the columns and the IF NOT EXISTS clauses are no-ops.
//
// Why these columns belong here, not inside `result` JSONB:
//   - EU AI Act Art. 13/14/15 require auditable per-decision traceability
//   - GDPR Art. 22 SAR responses query reasoning_chain directly
//   - Recruiter UI renders narrative without parsing JSONB

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`ALTER TABLE ai_agent_results ADD COLUMN IF NOT EXISTS reasoning_chain TEXT`);
  await knex.raw(`ALTER TABLE ai_agent_results ADD COLUMN IF NOT EXISTS confidence_score INTEGER`);
  await knex.raw(`ALTER TABLE ai_agent_results ADD COLUMN IF NOT EXISTS llm_metadata JSONB`);
}

export async function down(_knex: Knex): Promise<void> {
  // Forward-only — these columns are required for compliance.
}
