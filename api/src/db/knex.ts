import knex from 'knex';
import { envConfig } from '../config/env.js';

export const db = knex({
    client: 'pg', // ✅ MUST be string
    connection: {
        host: envConfig.MASTER_DB_HOST,
        port: Number(envConfig.MASTER_DB_PORT),
        user: envConfig.MASTER_DB_USER,
        password: envConfig.MASTER_DB_PASSWORD,
        database: envConfig.MASTER_DB_NAME,
        ssl: envConfig.MASTER_DB_SSL ? { rejectUnauthorized: false } : undefined,
    },
});
