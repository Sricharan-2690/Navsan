import { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export async function swaggerPlugin(app: FastifyInstance): Promise<void> {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Talent Bridge API',
        description: 'AI-powered hiring platform API focusing on automated resume screening and interactive audio analysis.',
        version: '1.0.0',
      },
      servers: [
        {
          url: '/',
          description: 'Current Environment'
        }
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
          tenantId: {
            type: 'apiKey',
            name: 'x-tenant-id',
            in: 'header',
            description: 'The subdomain of the tenant (e.g., "navsan")'
          }
        },
      },
      security: [
        {
          tenantId: [],
        },
      ],
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
    },
    staticCSP: true,
    transformStaticCSP: (header) => header,
  });
}
