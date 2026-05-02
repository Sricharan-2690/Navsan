import type { Knex } from 'knex';

// Align `jobs` with LLD Section 2.3 — hybrid model.
//
// LLD defines `jobs` with 11 columns. Drift since:
//   - schema.sql carried 13 extra columns
//   - api/update_jobs_schema.ts (loose script, never a migration) added 12 of
//     those 13 to cloud DBs that ran it; closing_date was a complete orphan
//   - api/src/modules/jobs/* read/write all 13 directly
//
// Per the hybrid pattern your LLD already uses (ai_reports.combined_report,
// ai_agent_results.result, applications.form_data) the right cut is:
//
//   * 6 NEW SCALAR COLUMNS — real query/filter targets, indexable:
//       opening_date, closing_date, work_type, employment_type,
//       required_experience_years, skill_requirement_level
//
//   * 1 NEW JSONB COLUMN `job_metadata` — display/AI-input only:
//       salary_range, core_skills, evaluation_criteria, red_flags,
//       nice_to_have, onboarding_training, candidate_expectation
//
// The migration is idempotent across three DB states:
//   (a) fresh DB with only the initial schema migration applied
//   (b) DB that ran Charan's script (12 extra columns, no closing_date)
//   (c) DB that ran the script AND was hand-patched with closing_date
// IF [NOT] EXISTS guards each ALTER. Backfill is conditional on the source
// column actually existing, so case (a) is a no-op for the data path.

const BACKFILL_FIELDS = [
  'salary_range',
  'core_skills',
  'evaluation_criteria',
  'red_flags',
  'nice_to_have',
  'onboarding_training',
  'candidate_expectation',
];

export async function up(knex: Knex): Promise<void> {
  // 1. Add the new columns. job_metadata gets a NOT NULL default so backfill
  // can use the `||` concat operator without NULL handling per-column.
  await knex.raw(`
    ALTER TABLE jobs
      ADD COLUMN IF NOT EXISTS job_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS opening_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS closing_date TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS work_type VARCHAR(50),
      ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50),
      ADD COLUMN IF NOT EXISTS required_experience_years NUMERIC(4,2),
      ADD COLUMN IF NOT EXISTS skill_requirement_level VARCHAR(20);
  `);

  // 2. Backfill job_metadata from each old column that exists. Each field
  // gets a separate guarded UPDATE so a missing column on a fresh DB is a
  // no-op (the IF EXISTS check skips the body), and on cloud the data is
  // preserved before the column is dropped in step 3.
  //
  // Field names are inlined into the DO block (Postgres can't bind params
  // through anonymous code blocks). Safe — BACKFILL_FIELDS is a constant.
  for (const field of BACKFILL_FIELDS) {
    await knex.raw(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'jobs' AND column_name = '${field}'
        ) THEN
          UPDATE jobs
          SET job_metadata = job_metadata || jsonb_build_object('${field}', "${field}")
          WHERE "${field}" IS NOT NULL;
        END IF;
      END
      $$;
    `);
  }

  // 3. Drop the 7 non-LLD columns now that data lives in job_metadata.
  await knex.raw(`
    ALTER TABLE jobs
      DROP COLUMN IF EXISTS salary_range,
      DROP COLUMN IF EXISTS core_skills,
      DROP COLUMN IF EXISTS evaluation_criteria,
      DROP COLUMN IF EXISTS red_flags,
      DROP COLUMN IF EXISTS nice_to_have,
      DROP COLUMN IF EXISTS onboarding_training,
      DROP COLUMN IF EXISTS candidate_expectation;
  `);

  // 4. Index supporting the auto-close query in jobs.service.ts:
  //    WHERE status = 'active' AND closing_date <= NOW()
  // Partial index keeps it small (closing_date is mostly NULL — most jobs
  // have no expiry).
  await knex.raw(`
    CREATE INDEX IF NOT EXISTS idx_jobs_closing_date
    ON jobs (closing_date)
    WHERE closing_date IS NOT NULL;
  `);
}

export async function down(_knex: Knex): Promise<void> {
  // Forward-only — recreating the 7 dropped columns would re-introduce the
  // LLD divergence this migration exists to remove. Audit data is preserved
  // inside job_metadata.
}
