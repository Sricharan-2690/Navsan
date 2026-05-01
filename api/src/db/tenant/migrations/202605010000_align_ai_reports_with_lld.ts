import type { Knex } from 'knex';

// Align ai_reports with LLD Section 2.3.
//
// The LLD defines ai_reports with 8 columns. Seven extra columns landed in the
// cloud DB via api/update_ai_reports_schema.ts, which was never converted to a
// migration. Local-dev DBs never picked them up — Stage 2 callbacks 500'd on
// fresh local stacks. Per LLD intent, structured numeric/categorical fields
// stay as columns; everything else (gate_decision, pipeline_status, raw output,
// etc.) belongs inside combined_report JSONB. Drop the seven extras.
//
// IF EXISTS guards make this idempotent across both states (cloud, where they
// exist, and local, where they don't).

const COLUMNS_TO_DROP = [
  'final_recommendation',
  'gate_decision',
  'jd_match_score',
  'pipeline_status',
  'raw_output',
  'risk_score',
  'timing_metadata',
];

export async function up(knex: Knex): Promise<void> {
  for (const col of COLUMNS_TO_DROP) {
    await knex.raw(`ALTER TABLE ai_reports DROP COLUMN IF EXISTS ${col}`);
  }
}

export async function down(_knex: Knex): Promise<void> {
  // Forward-only — the previous schema was unmigrated drift. Recreating it on
  // rollback would re-introduce the LLD divergence that caused B2.
}
