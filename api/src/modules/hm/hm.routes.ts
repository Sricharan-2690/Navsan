import { FastifyInstance } from 'fastify';
import { listEscalatedApplicationsController, hmApproveApplicationController, hmRejectApplicationController } from './hm.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';

export async function hmRoutes(app: FastifyInstance) {
  app.get(
    '/applications',
    { preHandler: [tenantContextMiddleware, authGuard] },
    listEscalatedApplicationsController
  );

  app.post<{ Params: { id: string }; Body: { reason?: string } }>(
    '/applications/:id/approve',
    { preHandler: [tenantContextMiddleware, authGuard] },
    hmApproveApplicationController
  );

  app.post<{ Params: { id: string }; Body: { reason?: string } }>(
    '/applications/:id/reject',
    { preHandler: [tenantContextMiddleware, authGuard] },
    hmRejectApplicationController
  );
}
