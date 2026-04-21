import config from './knexfile.js';
import Knex from 'knex';
import fs from 'fs';
import path from 'path';

async function main() {
    const db = Knex(config);

    console.log('Adding closing_date column if it does not exist...');
    try {
        await db.raw('ALTER TABLE jobs ADD COLUMN IF NOT EXISTS closing_date TIMESTAMP WITH TIME ZONE;');
        console.log('Column added or already exists.');
    } catch (err: any) {
        console.log('Error adding column (might exist):', err.message);
    }

    console.log('Running seed.sql...');
    const seedSql = fs.readFileSync(path.join(process.cwd(), 'seed.sql'), 'utf-8');
    try {
        await db.raw(seedSql);
        console.log('Seed executed successfully.');
    } catch (err: any) {
        console.error('Error running seed:', err.message);
    }

    await db.destroy();
}

main().catch(console.error);
