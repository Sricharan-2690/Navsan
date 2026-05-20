import { describe, expect, it } from 'vitest';
import { tenantWebsiteUrl, tenantLinkedinUrl } from '@/features/candidate-portal/pages/ApplicationStatusPage';
import type { Tenant } from '@/shared/types/domain';

describe('ApplicationStatusPage link helpers', () => {
  it('returns custom website and linkedin URLs if present in branding', () => {
    const tenant: Tenant = {
      id: 'tenant-1',
      name: 'Custom Corp',
      subdomain: 'custom',
      branding: {
        primaryColor: '#000',
        secondaryColor: '#fff',
        websiteUrl: 'https://mycustomdomain.com',
        linkedinUrl: 'https://linkedin.com/company/customcorp',
      },
    };

    expect(tenantWebsiteUrl(tenant)).toBe('https://mycustomdomain.com');
    expect(tenantLinkedinUrl(tenant)).toBe('https://linkedin.com/company/customcorp');
  });

  it('falls back to navsan specific links for navsan subdomain', () => {
    const tenant: Tenant = {
      id: 'tenant-2',
      name: 'Navsan',
      subdomain: 'navsan',
      branding: {
        primaryColor: '#000',
        secondaryColor: '#fff',
      },
    };

    expect(tenantWebsiteUrl(tenant)).toBe('https://navsan.com/');
    expect(tenantLinkedinUrl(tenant)).toBe('https://www.linkedin.com/company/navsan/posts/?feedView=all');
  });

  it('returns null for other subdomains without custom URLs', () => {
    const tenant: Tenant = {
      id: 'tenant-3',
      name: 'Generic Corp',
      subdomain: 'generic',
      branding: {
        primaryColor: '#000',
        secondaryColor: '#fff',
      },
    };

    expect(tenantWebsiteUrl(tenant)).toBeNull();
    expect(tenantLinkedinUrl(tenant)).toBeNull();
  });

  it('handles null tenant safely', () => {
    expect(tenantWebsiteUrl(null)).toBeNull();
    expect(tenantLinkedinUrl(null)).toBeNull();
  });
});
