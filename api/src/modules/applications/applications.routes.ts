import { FastifyInstance } from 'fastify';
import { 
  submitApplicationController, listApplicationsController, 
  getApplicationController, getApplicationResumeController, submitAudioController, 
  verifyStage2TokenController, triggerScreeningController,
  triggerAnalysisController, getApplicationStatusController,
  updateApplicationController, escalateApplicationController
} from './applications.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard } from '../../middleware/authGuard.js';
import { candidateSessionGuard } from '../../middleware/candidateSessionGuard.js';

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

  // Phase 4: Stage 2 token verify — step 1 (no body) sends OTP, step 2 (with otp body) returns session_token
  // Rate limited to 5 per 10 minutes per IP to prevent brute force
  app.post<{ Params: { token: string }; Body: { otp?: string } }>(
    '/applications/:token/verify',
    {
      preHandler: [tenantContextMiddleware],
      config: { rateLimit: { max: 5, timeWindow: '10 minutes' } },
    },
    verifyStage2TokenController
  );

  // Phase 4: Audio submission — protected by candidateSessionGuard (API-signed JWT from verify step)
  // LLD rate limit: 5 per IP per hour (audio uploads are heavy and trigger Tier 2 LLM cost).
  app.post<{ Params: { token: string } }>(
    '/applications/:token/stage2',
    {
      preHandler: [tenantContextMiddleware, candidateSessionGuard],
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
    },
    submitAudioController
  );

  app.get<{ Params: { id: string } }>(
    '/applications/:id/status',
    { preHandler: [tenantContextMiddleware] },
    getApplicationStatusController
  );

  // Recruiter: manually re-trigger Stage 1 screening
  app.post<{ Params: { id: string } }>(
    '/applications/:id/screen',
    { preHandler: [tenantContextMiddleware, authGuard] },
    triggerScreeningController
  );

  // Recruiter: manually re-trigger Stage 2 analysis
  app.post<{ Params: { id: string } }>(
    '/applications/:id/analyze',
    { preHandler: [tenantContextMiddleware, authGuard] },
    triggerAnalysisController
  );

  // ── Recruiter Routes (JWT required) ──────────────────────────────────────────

  // Phase 7: List all applications in this tenant (dashboard polling) — paginated
  app.get<{ Querystring: { page?: string; limit?: string } }>(
    '/applications',
    { preHandler: [tenantContextMiddleware, authGuard] },
    listApplicationsController
  );

  // Recruiter: stream resume PDF with friendly JSON errors (avoids raw Azure XML in the browser)
  app.get<{ Params: { id: string } }>(
    '/applications/:id/resume',
    {
      preHandler: [tenantContextMiddleware, authGuard],
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
      },
    },
    getApplicationResumeController,
  );

  // Phase 8: Fetch single application full report
  app.get<{ Params: { id: string } }>(
    '/applications/:id',
    { preHandler: [tenantContextMiddleware, authGuard] },
    getApplicationController
  );

  // Testing: Update application details manually
  app.patch<{ Params: { id: string }; Body: Record<string, any> }>(
    '/applications/:id',
    { preHandler: [tenantContextMiddleware, authGuard] },
    updateApplicationController
  );

  // Phase 9: Escalate to Hiring Manager
  app.post<{ Params: { id: string }; Body: { target: string; note?: string } }>(
    '/applications/:id/escalate',
    { preHandler: [tenantContextMiddleware, authGuard] },
    escalateApplicationController
  );
}

