import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { envConfig } from '../config/env.js';

export async function candidateSessionGuard(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Missing or invalid authentication token' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, envConfig.CANDIDATE_SESSION_SECRET) as {
      application_id: string;
      stage2_token: string;
      iat: number;
      exp: number;
    };

    // Attach to request
    (request as any).candidateSession = decoded;
  } catch (err) {
    request.log.error({ err }, 'Failed to verify candidate session token');
    return reply.status(401).send({ error: 'Invalid or expired session token' });
  }
}
