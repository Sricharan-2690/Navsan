import { Redis } from 'ioredis';
import { envConfig } from './env.js';

/**
 * Shared Redis client for state storage (OTP, PII Masking, Caching).
 * Uses lazyConnect so the server boots even if Redis is unavailable.
 */
export const redisClient = new Redis({
  host: envConfig.REDIS_HOST,
  port: envConfig.REDIS_PORT,
  maxRetriesPerRequest: null, // BullMQ recommendation
  lazyConnect: true,          // Don't connect until first command
  retryStrategy(times) {
    if (times > 3) {
      console.warn('[Redis] Max retries reached. Redis features will be unavailable.');
      return null; // Stop retrying
    }
    return Math.min(times * 500, 2000);
  },
});

let hasLoggedError = false;
redisClient.on('error', (err) => {
  if (!hasLoggedError) {
    console.error('[Redis] Connection error (suppressing further logs):', err.message);
    hasLoggedError = true;
  }
});
redisClient.on('connect', () => {
  hasLoggedError = false;
  console.log('[Redis] Connected to shared instance.');
});

// Attempt connection but don't crash if it fails
redisClient.connect().catch(() => {
  console.warn('[Redis] Could not connect on startup. Redis-dependent features (OTP, PII Masking, Queues) will be unavailable.');
});
