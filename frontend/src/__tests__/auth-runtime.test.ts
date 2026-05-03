import { describe, expect, it } from 'vitest';
import { createDevSession } from '@/features/auth/authAdapter';
import { loginDestinationForRole, protectedRouteDestination, routeDestinationForRole } from '@/features/auth/routing';
import { buildApiHeaders } from '@/shared/api/runtime';

describe('auth and API runtime', () => {
  it('creates a dev auth session behind the auth adapter boundary', () => {
    const session = createDevSession({ tenantId: 'navsan', token: 'test' });
    expect(session.token).toBe('test');
    expect(session.user).toMatchObject({
      email: 'recruiter@navsan.example',
      role: 'recruiter',
    });
  });

  it('attaches tenant and bearer headers only when present', () => {
    expect(buildApiHeaders({ token: 'test', tenantId: 'navsan' })).toMatchObject({
      Authorization: 'Bearer test',
      'x-tenant-id': 'navsan',
    });
    expect(buildApiHeaders({ token: null, tenantId: null }).Authorization).toBeUndefined();
  });

  it('redirects protected routes to login with a return path', () => {
    expect(protectedRouteDestination(false, '/jobs/job-1')).toBe('/login?from=%2Fjobs%2Fjob-1');
    expect(protectedRouteDestination(true, '/jobs/job-1')).toBeNull();
  });

  it('does not carry platform-admin redirects into recruiter login', () => {
    expect(loginDestinationForRole('recruiter', '/platform/tenants')).toBe('/jobs');
    expect(loginDestinationForRole('super_admin', '/jobs')).toBe('/platform/tenants');
    expect(loginDestinationForRole('super_admin', '/platform/tenants')).toBe('/platform/tenants');
  });

  it('redirects non-admin authenticated users away from platform routes', () => {
    expect(routeDestinationForRole('recruiter', '/platform/tenants')).toBe('/jobs');
    expect(routeDestinationForRole('super_admin', '/platform/tenants')).toBeNull();
    expect(routeDestinationForRole('recruiter', '/jobs')).toBeNull();
  });
});
