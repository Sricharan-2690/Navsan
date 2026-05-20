// Fastify request augmentation — Step 2 + Step 3 will fill these in
import { Knex } from 'knex';

declare module 'fastify' {
  interface FastifyRequest {
    tenant?: {
      id: string;
      name: string;
      subdomain: string;
      db_name: string;
      branding?: {
        logo_url?: string;
        primary_color?: string;
        secondary_color?: string;
        custom_css?: string;
        favicon_url?: string;
        website_url?: string | null;
        linkedin_url?: string | null;
      };
    };
    tenantDb?: Knex;
    user?: {
      id: string;
      email: string;
      role: string;
    };
  }
}
