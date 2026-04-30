import { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';

export async function corsPlugin(app: FastifyInstance): Promise<void> {
  await app.register(cors, {
    // Allows any origin
    origin: (origin, cb) => {
      cb(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    // By omitting allowedHeaders, fastify/cors automatically reflects the requested headers.
    // This prevents preflight failures from unexpected browser headers.
    optionsSuccessStatus: 200
  });
}