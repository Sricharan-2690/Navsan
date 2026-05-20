import { describe, expect, it } from 'vitest';
import { normalizeTenant } from '@/features/admin/services/adminApi';

describe('adminApi Normalizers', () => {
  it('normalizes tenant with website_url and linkedin_url correctly', () => {
    const rawData = {
      id: 'tenant-1',
      name: 'Acme Corp',
      subdomain: 'acme',
      db_name: 'tenant_acme',
      plan_type: 'enterprise',
      status: 'active',
      logo_url: 'https://acme.com/logo.png',
      website_url: 'https://acme.com',
      linkedin_url: 'https://linkedin.com/company/acme'
    };

    const normalized = normalizeTenant(rawData);

    expect(normalized.branding.websiteUrl).toBe('https://acme.com');
    expect(normalized.branding.linkedinUrl).toBe('https://linkedin.com/company/acme');
  });

  it('normalizes tenant correctly when website_url and linkedin_url are missing', () => {
    const rawData = {
      id: 'tenant-2',
      name: 'Old Corp',
      subdomain: 'oldcorp',
      db_name: 'tenant_oldcorp',
      plan_type: 'standard',
      status: 'active'
    };

    const normalized = normalizeTenant(rawData);

    expect(normalized.branding.websiteUrl).toBeNull();
    expect(normalized.branding.linkedinUrl).toBeNull();
  });
});
