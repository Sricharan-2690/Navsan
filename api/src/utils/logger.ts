/**
 * Shared structured logger for the entire Talent Bridge API.
 *
 * Used by:
 *   - BullMQ workers (no access to request.log)
 *   - Scheduler
 *   - DB utilities (getTenantDb)
 *   - Any non-HTTP code path
 *
 * HTTP controllers should continue using `request.log` (Fastify's per-request
 * child logger) which automatically injects requestId and route context.
 */
import pino from 'pino';
import { envConfig } from '../config/env.js';

const isDev = envConfig.NODE_ENV !== 'production';

export const logger = pino({
  level: envConfig.LOG_LEVEL,

  // Pretty-print locally; raw JSON in production (stdout → Azure Monitor / Log Analytics)
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss.l',
          ignore: 'pid,hostname',
        },
      }
    : undefined,

  // Base fields on every log line
  base: {
    service: 'talent-bridge-api',
    env: envConfig.NODE_ENV,
  },

  // ISO timestamp
  timestamp: pino.stdTimeFunctions.isoTime,
});

// Typed child-logger factory — call this in workers to attach context once
export function workerLogger(workerName: string) {
  return logger.child({ worker: workerName });
}
