import { FastifyInstance } from 'fastify';
import {
  createJobController, listJobsController, getJobController,
  updateJobController, closeJobController, getJobCandidatesController,
  getJobQuestionsController, getJobFiltersController, parseJdController
} from './jobs.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';
import { authGuard, optionalAuthGuard } from '../../middleware/authGuard.js';

const jobPostingBodySchema = {
  type: 'object',
  properties: {
    // ── Flat format (direct DB columns) ──
    title: { type: 'string' },
    description: { type: 'string' },
    requirements: { type: 'string' },
    department: { type: 'string' },
    location: { type: 'string' },
    status: { type: 'string', enum: ['active', 'paused', 'closed'] },
    match_threshold: { type: 'integer' },
    work_type: { type: 'string' },
    employment_type: { type: 'string' },
    required_experience_years: { type: 'number' },
    salary_range: {
      type: 'object',
      properties: {
        min: { type: 'number' },
        max: { type: 'number' },
        currency: { type: 'string' },
        period: { type: 'string' },
      }
    },
    skill_requirement_level: { type: 'string' },
    onboarding_training: { type: 'string' },
    opening_date: { type: 'string' },
    closing_date: { type: 'string' },
    core_skills: { type: 'array', items: { type: 'string' } },
    evaluation_criteria: { type: 'object', additionalProperties: { type: 'number' } },
    red_flags: {
      type: 'object',
      properties: {
        predefined: { type: 'array', items: { type: 'string' } },
        custom: { type: 'array', items: { type: 'string' } },
      }
    },
    nice_to_have: {
      type: 'object',
      properties: {
        predefined: { type: 'array', items: { type: 'string' } },
        custom: { type: 'array', items: { type: 'string' } },
      }
    },
    candidate_expectation: { type: 'string' },
    // ── Nested format (job_posting envelope) ──
    job_posting: {
      type: 'object',
      properties: {
        role_overview: {
          type: 'object',
          properties: {
            job_title: { type: 'string' },
            department_team: { type: 'string' },
            work_type: { type: 'string' },
            employment_type: { type: 'string' },
            required_experience_years: { type: 'number' },
            salary_range: {
              type: 'object',
              properties: {
                min: { type: 'number' },
                max: { type: 'number' },
                currency: { type: 'string' },
              }
            },
            opening_date: { type: 'string' },
            closing_date: { type: 'string' },
          }
        },
        skill_requirement_level: { type: 'string' },
        onboarding_training: { type: 'string' },
        core_skills: { type: 'array', items: { type: 'string' } },
        evaluation_criteria: { type: 'object', additionalProperties: { type: 'number' } },
        red_flags: {
          type: 'object',
          properties: {
            predefined: { type: 'array', items: { type: 'string' } },
            custom: { type: 'array', items: { type: 'string' } },
          }
        },
        nice_to_have: {
          type: 'object',
          properties: {
            predefined: { type: 'array', items: { type: 'string' } },
            custom: { type: 'array', items: { type: 'string' } },
          }
        },
        candidate_expectation: { type: 'string' },
        match_threshold: { type: 'integer' },
      }
    }
  }
};

const commonHeaders = {
  type: 'object',
  properties: {
    'x-tenant-id': { type: 'string', description: 'Tenant subdomain (e.g. navsan)' },
  },
  required: ['x-tenant-id'],
};

export async function jobsRoutes(app: FastifyInstance) {
  // ── Public Routes ─────────────────────────────────────────────────────────
  // Generic must match the querystring schema below for the controller types to line up.
  app.get<{ Querystring: { location?: string; department?: string } }>('/jobs', {
    preHandler: [tenantContextMiddleware],
    schema: {
      tags: ['Jobs'],
      summary: 'List jobs for the tenant (active, paused, and closed)',
      headers: commonHeaders,
      querystring: {
        type: 'object',
        properties: {
          location: { type: 'string', description: 'Filter by location' },
          department: { type: 'string', description: 'Filter by department' },
        }
      },
      response: { 200: { type: 'object', properties: { jobs: { type: 'array' } } } }
    }
  }, listJobsController);

  app.get('/jobs/filters', {
    preHandler: [tenantContextMiddleware],
    schema: {
      tags: ['Jobs'],
      summary: 'Get unique locations and departments from listed jobs',
      headers: commonHeaders,
    }
  }, getJobFiltersController);

  app.get<{ Params: { id: string } }>('/jobs/:id', {
    preHandler: [tenantContextMiddleware, optionalAuthGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'Get a single job by ID (recruiter projection if authenticated, public projection otherwise)',
      headers: commonHeaders,
      params: { type: 'object', properties: { id: { type: 'string', format: 'uuid', description: 'Job UUID' } }, required: ['id'] },
    }
  }, getJobController);

  // ── Protected Routes ──────────────────────────────────────────────────────
  app.post<{ Body: import('./jobs.types.js').JobInput | import('./jobs.types.js').JobPostingInput }>('/jobs', {
    preHandler: [tenantContextMiddleware, authGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'Create a new job posting (Recruiter only)',
      security: [{ bearerAuth: [] }, { tenantId: [] }],
      headers: {
        type: 'object',
        properties: {
          'x-tenant-id': { type: 'string', description: 'Tenant subdomain' },
          authorization: { type: 'string', description: 'Bearer <token> — use "Bearer test" in dev mode' },
        },
        required: ['x-tenant-id'],
      },
      body: jobPostingBodySchema,
    }
  }, createJobController);

  app.patch<{ Params: { id: string }; Body: import('./jobs.types.js').JobUpdateInput }>('/jobs/:id', {
    preHandler: [tenantContextMiddleware, authGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'Update a job posting',
      security: [{ bearerAuth: [] }, { tenantId: [] }],
      headers: {
        type: 'object',
        properties: {
          'x-tenant-id': { type: 'string' },
          authorization: { type: 'string', description: 'Bearer test' },
        },
      },
      params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } }, required: ['id'] },
      body: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['active', 'paused', 'closed'] },
          match_threshold: { type: 'integer' },
          title: { type: 'string' },
          description: { type: 'string' },
        }
      }
    }
  }, updateJobController);

  app.delete<{ Params: { id: string } }>('/jobs/:id', {
    preHandler: [tenantContextMiddleware, authGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'Close/Delete a job listing',
      security: [{ bearerAuth: [] }, { tenantId: [] }],
      headers: {
        type: 'object',
        properties: {
          'x-tenant-id': { type: 'string' },
          authorization: { type: 'string', description: 'Bearer test' },
        },
      },
      params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } }, required: ['id'] },
    }
  }, closeJobController);

  app.get<{ Params: { id: string } }>('/jobs/:id/candidates', {
    preHandler: [tenantContextMiddleware, authGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'List all candidates who applied for a specific job',
      security: [{ bearerAuth: [] }, { tenantId: [] }],
      headers: {
        type: 'object',
        properties: {
          'x-tenant-id': { type: 'string' },
          authorization: { type: 'string', description: 'Bearer <token>' },
        },
        required: ['x-tenant-id', 'authorization'],
      },
      params: { type: 'object', properties: { id: { type: 'string', format: 'uuid', description: 'Job UUID' } }, required: ['id'] },
    }
  }, getJobCandidatesController);

  app.post('/jobs/parse', {
    preHandler: [tenantContextMiddleware, authGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'Parse a JD (text or PDF/DOCX) into structured fields via the AI pipeline',
      security: [{ bearerAuth: [] }, { tenantId: [] }],
    }
  }, parseJdController);

  app.get<{ Params: { id: string } }>('/jobs/:id/questions', {
    preHandler: [tenantContextMiddleware, authGuard],
    schema: {
      tags: ['Jobs'],
      summary: 'Get the generated question pool for a specific job',
      security: [{ bearerAuth: [] }, { tenantId: [] }],
      headers: {
        type: 'object',
        properties: {
          'x-tenant-id': { type: 'string' },
          authorization: { type: 'string', description: 'Bearer <token>' },
        },
        required: ['x-tenant-id'],
      },
      params: { type: 'object', properties: { id: { type: 'string', format: 'uuid', description: 'Job UUID' } }, required: ['id'] },
    }
  }, getJobQuestionsController);
}
