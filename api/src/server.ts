import Fastify from 'fastify';
import { envConfig } from './config/env.js';

const app = Fastify({
  logger: {
    level: envConfig.LOG_LEVEL,
  },
});

app.get('/healthz', async () => ({ status: 'ok' }));

const start = async () => {
  try {
    await app.listen({ port: envConfig.PORT, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
