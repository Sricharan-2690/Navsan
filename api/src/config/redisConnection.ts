import type { ConnectionOptions } from 'bullmq';
import type { RedisOptions } from 'ioredis';
import { envConfig } from './env.js';

export const redisConnection: RedisOptions = {
  host: envConfig.REDIS_HOST,
  port: envConfig.REDIS_PORT,
  password: envConfig.REDIS_PASSWORD || undefined,
  tls: envConfig.REDIS_TLS ? {} : undefined,
  enableOfflineQueue: false,
  lazyConnect: false,
  maxRetriesPerRequest: null,
};

export const bullMqConnection = redisConnection as ConnectionOptions;
