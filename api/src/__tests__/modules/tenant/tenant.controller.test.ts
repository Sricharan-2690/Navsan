import { describe, it, expect, vi } from 'vitest';
import { FastifyRequest, FastifyReply } from 'fastify';
import { getTenantBrandingController } from '../../../modules/tenant/tenant.controller.js';

describe('getTenantBrandingController', () => {
  it('returns 400 if tenant context is missing', async () => {
    const req = {} as FastifyRequest;
    const send = vi.fn();
    const status = vi.fn().mockReturnValue({ send });
    const reply = { status } as unknown as FastifyReply;

    await getTenantBrandingController(req, reply);

    expect(status).toHaveBeenCalledWith(400);
    expect(send).toHaveBeenCalledWith({ error: 'Tenant context missing' });
  });

  it('returns the tenant branding without custom_css', async () => {
    const mockBranding = {
      logo_url: 'https://navsan.com/logo.png',
      primary_color: '#000000',
      secondary_color: '#ffffff',
      custom_css: 'body { color: red }',
      favicon_url: null,
      website_url: 'https://navsan.com',
      linkedin_url: 'https://linkedin.com/company/navsan',
    };

    const req = {
      tenant: { branding: mockBranding },
    } as unknown as FastifyRequest;

    const send = vi.fn();
    const reply = { send } as unknown as FastifyReply;

    await getTenantBrandingController(req, reply);

    expect(send).toHaveBeenCalledTimes(1);
    const arg = send.mock.calls[0][0];
    expect(arg.branding).not.toHaveProperty('custom_css');
    expect(arg.branding).toMatchObject({
      logo_url: 'https://navsan.com/logo.png',
      primary_color: '#000000',
      secondary_color: '#ffffff',
      favicon_url: null,
      website_url: 'https://navsan.com',
      linkedin_url: 'https://linkedin.com/company/navsan',
    });
  });
});
