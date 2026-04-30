import { FastifyInstance } from 'fastify';
import { createCandidateController, listCandidatesController, getCandidateController, getCandidateReportController } from './candidate.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';
import { CandidateInput } from './candidate.types.js';

export async function candidateRoutes(app: FastifyInstance) {
  // Public route (needs tenant only)
  app.post<{ Body: CandidateInput }>('/candidates', { preHandler: [tenantContextMiddleware] }, createCandidateController);

  // GDPR Process: Right to Erasure (candidate self-service, OTP-verified inside controller)
  app.delete<{ Body: { email: string; otp: string } }>('/candidates/me', { preHandler: [tenantContextMiddleware] }, async (req, reply) => {
    const { deleteCandidateDataController } = await import('./candidate.controller.js');
    return deleteCandidateDataController(req, reply);
  });

  // ── Protected Routes (Recruiter — JWT required) ───────────────────────────
  app.get('/candidates', { preHandler: [tenantContextMiddleware, authGuard] }, listCandidatesController);
  app.get<{ Params: { id: string } }>('/candidates/:id', { preHandler: [tenantContextMiddleware, authGuard] }, getCandidateController);

  // Full AI report card for a candidate — LLD section 3.5
  app.get<{ Params: { id: string } }>('/candidates/:id/report', { preHandler: [tenantContextMiddleware, authGuard] }, getCandidateReportController);
}