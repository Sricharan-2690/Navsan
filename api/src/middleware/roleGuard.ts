import { FastifyRequest, FastifyReply } from 'fastify';

export function requireRole(allowedRoles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.user || !request.user.role || !allowedRoles.includes(request.user.role)) {
      return reply.status(403).send({ error: 'Forbidden: Insufficient role permissions' });
    }
  };
}
