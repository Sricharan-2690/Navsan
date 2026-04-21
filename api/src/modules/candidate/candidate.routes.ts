import { FastifyInstance } from 'fastify';
import { createCandidateController, listCandidatesController, getCandidateController } from './candidate.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';
import { CandidateInput } from './candidate.types.js';

export async function candidateRoutes(app: FastifyInstance) {
  // Public route (needs tenant only)
  app.post<{ Body: CandidateInput }>('/candidates', { preHandler: [tenantContextMiddleware] }, createCandidateController);

  // GDPR Process: Right to Erasure
  app.delete<{ Body: { email: string; otp: string } }>('/candidates/me', { preHandler: [tenantContextMiddleware] }, async (req, reply) => {
    // Controller logic will be implemented in candidate.controller.ts
    const { deleteCandidateDataController } = await import('./candidate.controller.js');
    return deleteCandidateDataController(req, reply);
  });

  // Protected routes (needs tenant AND auth)
  app.get('/candidates', { preHandler: [tenantContextMiddleware, authGuard] }, listCandidatesController);
  app.get<{ Params: { id: string } }>('/candidates/:id', { preHandler: [tenantContextMiddleware, authGuard] }, getCandidateController);
}