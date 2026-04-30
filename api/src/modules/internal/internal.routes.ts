import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { internalCallbackController, internalQuestionsCallbackController } from './internal.controller.js';
import { envConfig } from '../../config/env.js';

async function internalSecretGuard(request: FastifyRequest, reply: FastifyReply) {
  const secret = request.headers['x-internal-secret'];
  if (!secret || secret !== envConfig.INTERNAL_SECRET) {
    return reply.status(403).send({ error: 'Forbidden: Invalid internal secret' });
  }
}

export async function internalRoutes(app: FastifyInstance) {
  app.post(
    '/internal/callback',
    { preHandler: [internalSecretGuard] },
    internalCallbackController
  );

  app.post(
    '/internal/questions-callback',
    { preHandler: [internalSecretGuard] },
    internalQuestionsCallbackController
  );
}
