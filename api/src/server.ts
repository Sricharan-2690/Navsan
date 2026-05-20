import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { envConfig } from './config/env.js';
import { isAzureBlobStorageConfigured } from './utils/blobStorage.js';

import { healthRoutes } from './routes/health.routes.js';
import { candidateRoutes } from './modules/candidate/candidate.routes.js';
import { jobsRoutes } from './modules/jobs/jobs.routes.js';
import { applicationsRoutes } from './modules/applications/applications.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { internalRoutes } from './modules/internal/internal.routes.js';
import { recruiterRoutes } from './modules/recruiter/recruiter.routes.js';
import { tenantRoutes } from './modules/tenant/tenant.routes.js';
import { hmRoutes } from './modules/hm/hm.routes.js';
import { notificationWorker } from './queue/workers/notification.worker.js';
import { aiProcessorWorker, fullAnalysisWorker } from './queue/workers/aiProcessor.worker.js';
import { initScheduler, schedulerWorker } from './queue/scheduler.js';

import { swaggerPlugin } from './plugins/swagger.js';
import { corsPlugin } from './plugins/cors.js';
import { rateLimitPlugin } from './plugins/rateLimit.js';

const usePrettyLogs = envConfig.PRETTY_LOGS;

const app = Fastify({
  logger: {
    level: envConfig.LOG_LEVEL,
    // Pretty-print in dev; raw JSON in production (stdout → Azure Monitor)
    ...(usePrettyLogs
      ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss.l',
            ignore: 'pid,hostname',
            messageFormat: '{msg} [{req.method} {req.url}]',
          },
        },
      }
      : {}),
    // Scrub sensitive fields from auto-logged request/response
    serializers: {
      req(req) {
        return {
          method: req.method,
          url: req.url,
          hostname: req.hostname,
          remoteAddress: req.ip,
          requestId: req.id,
        };
      },
    },
  },
  // Generate a short unique request ID for trace correlation across logs
  genReqId: () => `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
});

// Explicitly log worker startup to ensure imports are not tree-shaken and to provide visibility
app.log.info(`[Queue] ${notificationWorker.name} Worker Active`);
app.log.info(`[Queue] ${aiProcessorWorker.name} Worker Active`);
app.log.info(`[Queue] ${fullAnalysisWorker.name} Worker Active`);
app.log.info(`[Queue] ${schedulerWorker.name} Worker Active`);

// Start Scheduler
await initScheduler();

// Register Plugins
await swaggerPlugin(app);
await corsPlugin(app);
await rateLimitPlugin(app);

app.register(multipart, {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  }
});

app.setErrorHandler((error, request, reply) => {
  // If Redis is offline, BullMQ throws synchronous errors due to enableOfflineQueue: false
  if (error.message.includes('Redis connection is closed') || error.message.includes('offline queue is disabled')) {
    request.log.error(`[Queue] Service Unavailable - Redis down. Original error: ${error.message}`);
    return reply.status(503).send({ error: 'Service temporarily unavailable. Please try again in a few moments.' });
  }

  // Fallback to default Fastify error handler
  request.log.error(error);
  if (error.statusCode) {
    return reply.status(error.statusCode).send(error);
  }
  return reply.status(500).send({ error: 'Internal Server Error', stack: error.stack, message: error.message });
});

app.register(healthRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(candidateRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(jobsRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(applicationsRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(adminRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(internalRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(recruiterRoutes, {
  prefix: `/${envConfig.API_VERSION}`,
});

app.register(tenantRoutes, {
  prefix: `/${envConfig.API_VERSION}/tenant`,
});

app.register(hmRoutes, {
  prefix: `/${envConfig.API_VERSION}/hm`,
});









if (!isAzureBlobStorageConfigured()) {
  const msg =
    'AZURE_STORAGE_ACCOUNT / AZURE_STORAGE_KEY are not set on the API — resume/audio links will be unsigned (PublicAccessNotPermitted on private storage). Set them in api/.env for local dev.';
  if (envConfig.NODE_ENV === 'production') {
    app.log.error(msg);
  } else {
    app.log.warn(msg);
  }
}

const start = async () => {
  try {
    await app.listen({ port: envConfig.PORT, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
