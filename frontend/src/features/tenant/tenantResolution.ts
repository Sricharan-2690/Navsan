import type { Tenant } from '@/shared/types/domain';

export const DEFAULT_BRANDING = {
  primaryColor: '#f97316',
  secondaryColor: '#ea580c',
};

export function resolveTenantId(envTenantId?: string, hostname?: string): string | null {
  const fromEnv = envTenantId?.trim();
  if (fromEnv) return fromEnv;
  const host = hostname?.trim().toLowerCase();
  if (!host || host === 'localhost' || host.startsWith('127.') || host.startsWith('[')) return null;
  const firstLabel = host.split('.')[0];
  if (!firstLabel || firstLabel === 'www') return null;
  return firstLabel;
}

export function tenantFromId(id: string): Tenant {
  return {
    id,
    subdomain: id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    branding: {
      ...DEFAULT_BRANDING,
    },
  };
}
