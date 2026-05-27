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
  ALLOW_DEV_AUTH: process.env.ALLOW_DEV_AUTH === 'true' || process.env.NODE_ENV !== 'production',
  PRETTY_LOGS: process.env.PRETTY_LOGS === 'true' || (process.env.PRETTY_LOGS !== 'false' && process.env.NODE_ENV !== 'production'),

  MASTER_DB_HOST: process.env.MASTER_DB_HOST || 'localhost',
  MASTER_DB_PORT: Number(process.env.MASTER_DB_PORT) || 5432,
  MASTER_DB_NAME: process.env.MASTER_DB_NAME || 'talentbridge_master',
  MASTER_DB_USER: requireEnv('MASTER_DB_USER'),
  MASTER_DB_PASSWORD: requireEnv('MASTER_DB_PASSWORD'),
  MASTER_DB_SSL: process.env.MASTER_DB_SSL === 'true',

  REDIS_HOST: process.env.REDIS_HOST || 'localhost',
  REDIS_PORT: Number(process.env.REDIS_PORT) || 6379,
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || '',
  REDIS_TLS: process.env.REDIS_TLS === 'true',

  AI_PIPELINE_URL: process.env.AI_PIPELINE_URL || 'http://localhost:8000',

  AZURE_STORAGE_ACCOUNT: process.env.AZURE_STORAGE_ACCOUNT || '',
  AZURE_STORAGE_KEY: process.env.AZURE_STORAGE_KEY || '',
  AZURE_STORAGE_CONTAINER: process.env.AZURE_STORAGE_CONTAINER || 'talentbridge',

  ENTRA_TENANT_ID: process.env.ENTRA_TENANT_ID || '',
  ENTRA_CLIENT_ID: process.env.ENTRA_CLIENT_ID || '',
  ENTRA_AUTHORITY: process.env.ENTRA_AUTHORITY || '',
  ENTRA_JWKS_URI: process.env.ENTRA_JWKS_URI || '',

  SENDGRID_API_KEY: process.env.SENDGRID_API_KEY || '',
  SENDGRID_FROM_EMAIL: process.env.SENDGRID_FROM_EMAIL || 'noreply@talentbridge.io',
  EMAIL_CANCELLATION_DELAY_MS: process.env.EMAIL_CANCELLATION_DELAY_MS ? Number(process.env.EMAIL_CANCELLATION_DELAY_MS) : 900000, // 15 mins default

  RECAPTCHA_SECRET_KEY: process.env.RECAPTCHA_SECRET_KEY || '',
  RECAPTCHA_MIN_SCORE: process.env.RECAPTCHA_MIN_SCORE ? Number(process.env.RECAPTCHA_MIN_SCORE) : 0.5,

  // Internal service-to-service secret (AI Pipeline → Node API callback)
  INTERNAL_SECRET: process.env.INTERNAL_SECRET || 'dev-internal-secret-change-in-prod',

  // Candidate Session Secret for Stage 2 uploads
  CANDIDATE_SESSION_SECRET: process.env.CANDIDATE_SESSION_SECRET || 'dev-candidate-session-secret',

  LOG_LEVEL: process.env.LOG_LEVEL || 'info',

  HM_SCORE_WEIGHT: process.env.HM_SCORE_WEIGHT ? Number(process.env.HM_SCORE_WEIGHT) : 0.7,
  HM_RECENCY_WEIGHT: process.env.HM_RECENCY_WEIGHT ? Number(process.env.HM_RECENCY_WEIGHT) : 0.3,
} as const;
