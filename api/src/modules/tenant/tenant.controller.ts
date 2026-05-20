import { FastifyRequest, FastifyReply } from 'fastify';

export async function getTenantBrandingController(
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (!request.tenant) {
    return reply.status(400).send({ error: 'Tenant context missing' });
  }

  // custom_css is excluded — super-admin-set, not safe for an unauthenticated endpoint.
  const branding = request.tenant.branding ?? {};
  const { logo_url, primary_color, secondary_color, favicon_url, website_url, linkedin_url } = branding;
  return reply.send({
    branding: { logo_url, primary_color, secondary_color, favicon_url, website_url, linkedin_url },
  });
}
