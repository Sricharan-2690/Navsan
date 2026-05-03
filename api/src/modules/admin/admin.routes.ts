import { FastifyInstance } from 'fastify';
import { createTenantController, listTenantsController } from './admin.controller.js';
import { authGuard } from '../../middleware/authGuard.js';

export async function adminRoutes(app: FastifyInstance) {
  // Super Admin Routes (Protected by authGuard which decodes the JWT role)
  // We do NOT use tenantContextMiddleware here because Super Admins operate on the Master DB
  app.get(
    '/admin/tenants',
    { preHandler: [authGuard] },
    listTenantsController
  );

  app.post<{ Body: { name: string; subdomain: string; db_name: string; plan: string; } }>(
    '/admin/tenants', 
    { preHandler: [authGuard] },  // Must be authenticated super admin
    createTenantController
  );
}
