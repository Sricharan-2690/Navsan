import config from './knexfile.js';
import Knex from 'knex';

async function main() {
    const db = Knex(config);
    
    console.log('Adding new columns to ai_reports table...');
    try {
        await db.raw(`
            ALTER TABLE ai_reports 
            ADD COLUMN IF NOT EXISTS jd_match_score NUMERIC(5,4),
            ADD COLUMN IF NOT EXISTS risk_score NUMERIC(5,4),
            ADD COLUMN IF NOT EXISTS gate_decision VARCHAR(50),
            ADD COLUMN IF NOT EXISTS pipeline_status VARCHAR(20),
            ADD COLUMN IF NOT EXISTS final_recommendation VARCHAR(50),
            ADD COLUMN IF NOT EXISTS timing_metadata JSONB,
            ADD COLUMN IF NOT EXISTS raw_output JSONB;
        `);
        console.log('Columns added or already exist in ai_reports.');

    } catch (err: any) {
        console.error('Error adding columns:', err.message);
    }

    await db.destroy();
}

main().catch(console.error);
