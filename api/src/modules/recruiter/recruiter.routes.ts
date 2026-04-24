import { FastifyInstance } from 'fastify';
import { createActionController } from './recruiter.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';
import { RecruiterActionInput } from './recruiter.types.js';

export async function recruiterRoutes(app: FastifyInstance) {
  // POST action: shortlist / reject / next_stage — recruiter only
  app.post<{ Params: { id: string }; Body: RecruiterActionInput }>(
    '/applications/:id/actions',
    { preHandler: [tenantContextMiddleware, authGuard] },
    createActionController
  );

  // GET dashboard metrics — recruiter only
  app.get<{ Querystring: { job_id?: string } }>(
    '/metrics',
    { preHandler: [tenantContextMiddleware, authGuard] },
    async (request, reply) => {
      const { getDashboardMetricsController } = await import('./recruiter.controller.js');
      return getDashboardMetricsController(request, reply);
    }
  );
}
