import { FastifyInstance } from 'fastify';
import { createActionController, getDashboardMetricsController, listScreeningResultsController } from './recruiter.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';
import { RecruiterActionInput } from './recruiter.types.js';

export async function recruiterRoutes(app: FastifyInstance) {
  // POST action: shortlist / technical interview / HR round / offer / select / reject — recruiter only
  app.post<{ Params: { id: string }; Body: RecruiterActionInput }>(
    '/applications/:id/actions',
    { preHandler: [tenantContextMiddleware, authGuard] },
    createActionController
  );

  // GET dashboard metrics — recruiter only
  app.get<{ Querystring: { job_id?: string } }>(
    '/metrics',
    { preHandler: [tenantContextMiddleware, authGuard] },
    getDashboardMetricsController
  );

  // GET Stage 1 screening results — recruiter only
  app.get<{ Querystring: { job_id?: string } }>(
    '/screening-results',
    { preHandler: [tenantContextMiddleware, authGuard] },
    listScreeningResultsController
  );
}
