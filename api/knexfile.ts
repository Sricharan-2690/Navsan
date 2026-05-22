import type { Knex } from 'knex';
import dotenv from 'dotenv';

dotenv.config();

const config: Knex.Config = {
  client: 'pg',
  connection: {
    host: process.env.MASTER_DB_HOST || 'localhost',
    port: Number(process.env.MASTER_DB_PORT) || 5432,
    database: process.env.MASTER_DB_NAME || 'talentbridge_master',
    user: process.env.MASTER_DB_USER || '',
    password: process.env.MASTER_DB_PASSWORD || '',
  },
  migrations: {
    directory: './src/db/tenant/migrations',
    loadExtensions: ['.ts'],
  },
};

export default config;
