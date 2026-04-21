import { FastifyInstance } from 'fastify';
import { 
  submitApplicationController, listApplicationsController, 
  getApplicationController, submitAudioController, 
  sendOTPController 
} from './applications.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';

export async function applicationsRoutes(app: FastifyInstance) {
  // ── Public Routes (no JWT required) ──────────────────────────────────────────

  // Phase 2: Candidate submits application (Rate limited to 5 per minute per IP + reCAPTCHA inside)
  app.post(
    '/apply',
    {
      preHandler: [tenantContextMiddleware],
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    submitApplicationController
  );

  // Phase 4: OTP send — rate limited to 3 per 10 minutes per IP to prevent email spam
  app.post<{ Params: { id: string } }>(
    '/applications/:id/otp',
    {
      preHandler: [tenantContextMiddleware],
      config: { rateLimit: { max: 3, timeWindow: '10 minutes' } },
    },
    sendOTPController
  );

  // Phase 4: Audio submission — protected by OTP inside controller (no Entra ID for candidates)
  app.post<{ Params: { id: string } }>(
    '/applications/:id/audio',
    { preHandler: [tenantContextMiddleware] },
    submitAudioController
  );

  // ── Recruiter Routes (JWT required) ──────────────────────────────────────────

  // Phase 7: List all applications in this tenant (dashboard polling) — paginated
  app.get<{ Querystring: { page?: string; limit?: string } }>(
    '/applications',
    { preHandler: [tenantContextMiddleware, authGuard] },
    listApplicationsController
  );

  // Phase 8: Fetch single application full report
  app.get<{ Params: { id: string } }>(
    '/applications/:id',
    { preHandler: [tenantContextMiddleware, authGuard] },
    getApplicationController
  );
}

