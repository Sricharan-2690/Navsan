import knex, { Knex } from 'knex';
import { envConfig } from '../config/env.js';
import { logger } from '../utils/logger.js';

interface TenantDbConnection {
  knex: Knex;
  lastAccessed: number;
}

const cache = new Map<string, TenantDbConnection>();

// Evict idle connections every 5 minutes
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
setInterval(async () => {
  const now = Date.now();
  for (const [dbName, connection] of cache.entries()) {
    if (now - connection.lastAccessed > IDLE_TIMEOUT_MS) {
      logger.info({ dbName }, '[DB] Evicting idle tenant connection');
      cache.delete(dbName);
      try {
        await connection.knex.destroy();
      } catch (err) {
        logger.error({ dbName, err }, '[DB] Error destroying idle connection');
      }
    }
  }
}, 5 * 60 * 1000).unref();

export function getTenantDb(dbName: string): Knex {
  if (!cache.has(dbName)) {
    logger.info({ dbName }, '[DB] Initializing new tenant connection');
    cache.set(
      dbName,
      {
        knex: knex({
          client: 'pg',
          connection: {
            host: envConfig.MASTER_DB_HOST,
            port: Number(envConfig.MASTER_DB_PORT),
            user: envConfig.MASTER_DB_USER,
            password: envConfig.MASTER_DB_PASSWORD,
            database: dbName,
            ssl: envConfig.MASTER_DB_SSL ? { rejectUnauthorized: false } : undefined,
          },
          pool: {
            min: 1,
            max: 10,
          }
        }),
        lastAccessed: Date.now()
      }
    );
  } else {
    // Update last accessed time
    cache.get(dbName)!.lastAccessed = Date.now();
  }
  return cache.get(dbName)!.knex;
}
