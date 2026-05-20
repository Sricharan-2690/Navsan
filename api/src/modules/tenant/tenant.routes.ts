import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { getTenantBrandingController } from './tenant.controller.js';
import { tenantContextMiddleware } from '../../middleware/tenantContext.js';

export const tenantRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get(
    '/branding',
    {
      preHandler: tenantContextMiddleware,
      schema: {
        tags: ['Tenant'],
        description: 'Get public branding settings for the tenant',
        headers: {
          type: 'object',
          properties: {
            'x-tenant-id': { type: 'string' }
          },
          required: ['x-tenant-id']
        },
        response: {
          200: {
            type: 'object',
            properties: {
              branding: {
                type: 'object',
                properties: {
                  logo_url: { type: ['string', 'null'] },
                  primary_color: { type: ['string', 'null'] },
                  secondary_color: { type: ['string', 'null'] },
                  favicon_url: { type: ['string', 'null'] },
                  website_url: { type: ['string', 'null'] },
                  linkedin_url: { type: ['string', 'null'] },
                }
              }
            }
          }
        }
      }
    },
    getTenantBrandingController
  );
};
