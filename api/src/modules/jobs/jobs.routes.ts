import { FastifyInstance } from 'fastify';
import { 
  createJobController, listJobsController, getJobController, 
  updateJobController, closeJobController, getJobCandidatesController
} from './jobs.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';
import { JobInput, JobUpdateInput } from './jobs.types.js';

export async function jobsRoutes(app: FastifyInstance) {
  // Public route (needs tenant only)
  app.get('/jobs', { preHandler: [tenantContextMiddleware] }, listJobsController);
  app.get<{ Params: { id: string } }>('/jobs/:id', { preHandler: [tenantContextMiddleware] }, getJobController);

  // Protected routes (needs tenant AND auth)
  app.post<{ Body: JobInput }>('/jobs', { preHandler: [tenantContextMiddleware, authGuard] }, createJobController);
  app.patch<{ Params: { id: string }, Body: JobUpdateInput }>('/jobs/:id', { preHandler: [tenantContextMiddleware, authGuard] }, updateJobController);
  app.delete<{ Params: { id: string } }>('/jobs/:id', { preHandler: [tenantContextMiddleware, authGuard] }, closeJobController);

  // Get candidates/applications for a specific job
  app.get<{ Params: { id: string } }>('/jobs/:id/candidates', { preHandler: [tenantContextMiddleware, authGuard] }, getJobCandidatesController);
}
