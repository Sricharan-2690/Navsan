import config from './knexfile.js';
import Knex from 'knex';

async function main() {
    const db = Knex(config);
    
    console.log('Adding new columns to jobs table...');
    try {
        await db.raw(`
            ALTER TABLE jobs 
            ADD COLUMN IF NOT EXISTS opening_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            ADD COLUMN IF NOT EXISTS work_type VARCHAR(50),
            ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50),
            ADD COLUMN IF NOT EXISTS required_experience_years NUMERIC(4,2),
            ADD COLUMN IF NOT EXISTS salary_range JSONB,
            ADD COLUMN IF NOT EXISTS skill_requirement_level VARCHAR(20),
            ADD COLUMN IF NOT EXISTS onboarding_training VARCHAR(50),
            ADD COLUMN IF NOT EXISTS core_skills JSONB,
            ADD COLUMN IF NOT EXISTS evaluation_criteria JSONB,
            ADD COLUMN IF NOT EXISTS red_flags JSONB,
            ADD COLUMN IF NOT EXISTS nice_to_have JSONB,
            ADD COLUMN IF NOT EXISTS candidate_expectation TEXT;
        `);
        console.log('Columns added or already exist.');
    } catch (err: any) {
        console.error('Error adding columns:', err.message);
    }

    await db.destroy();
}

main().catch(console.error);
