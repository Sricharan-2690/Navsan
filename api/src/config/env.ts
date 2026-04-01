import dotenv from 'dotenv';

dotenv.config();

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (value === undefined || value === '') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return '';
  }
  return value;
};

export const envConfig = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 3000,
  API_VERSION: process.env.API_VERSION || 'v1',

  MASTER_DB_HOST: process.env.MASTER_DB_HOST || 'localhost',
  MASTER_DB_PORT: Number(process.env.MASTER_DB_PORT) || 5432,
  MASTER_DB_NAME: process.env.MASTER_DB_NAME || 'talentbridge_master',
  MASTER_DB_USER: requireEnv('MASTER_DB_USER'),
  MASTER_DB_PASSWORD: requireEnv('MASTER_DB_PASSWORD'),

  REDIS_HOST: process.env.REDIS_HOST || 'localhost',
  REDIS_PORT: Number(process.env.REDIS_PORT) || 6379,

  AI_PIPELINE_URL: process.env.AI_PIPELINE_URL || 'http://localhost:8000',

  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
} as const;
