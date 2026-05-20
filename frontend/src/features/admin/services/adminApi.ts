import { api } from '@/shared/api/client';
import { toApiRequestError } from '@/shared/api/errors';

export type PlatformTenantStatus = 'active' | 'provisioning_failed' | 'suspended' | string;

export type PlatformTenant = {
  id: string;
  name: string;
  subdomain: string;
  dbName: string;
  plan: string;
  status: PlatformTenantStatus;
  createdAt?: string | null;
  updatedAt?: string | null;
  branding: {
    logoUrl?: string | null;
    faviconUrl?: string | null;
    primaryColor?: string | null;
    secondaryColor?: string | null;
    websiteUrl?: string | null;
    linkedinUrl?: string | null;
  };
  billing: {
    planType?: string | null;
    billingCycle?: string | null;
    amount?: number | null;
    currency?: string | null;
    nextBillingDate?: string | null;
  };
};

export type CreateTenantInput = {
  name: string;
  subdomain: string;
  db_name: string;
  plan: string;
  primary_color?: string;
  secondary_color?: string;
  logo_url?: string;
  favicon_url?: string;
  website_url?: string;
  linkedin_url?: string;
};

type RawTenant = Record<string, unknown>;

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function asOptionalNumber(value: unknown): number | null {
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}

export function normalizeTenant(raw: RawTenant): PlatformTenant {
  return {
    id: asString(raw.id),
    name: asString(raw.name),
    subdomain: asString(raw.subdomain),
    dbName: asString(raw.db_name),
    plan: asString(raw.plan || raw.plan_type),
    status: asString(raw.status || 'unknown'),
    createdAt: asOptionalString(raw.created_at),
    updatedAt: asOptionalString(raw.updated_at),
    branding: {
      logoUrl: asOptionalString(raw.logo_url),
      faviconUrl: asOptionalString(raw.favicon_url),
      primaryColor: asOptionalString(raw.primary_color),
      secondaryColor: asOptionalString(raw.secondary_color),
      websiteUrl: asOptionalString(raw.website_url),
      linkedinUrl: asOptionalString(raw.linkedin_url),
    },
    billing: {
      planType: asOptionalString(raw.plan_type),
      billingCycle: asOptionalString(raw.billing_cycle),
      amount: asOptionalNumber(raw.amount),
      currency: asOptionalString(raw.currency),
      nextBillingDate: asOptionalString(raw.next_billing_date),
    },
  };
}

export async function listTenants(): Promise<PlatformTenant[]> {
  try {
    const response = await api.get('/v1/admin/tenants');
    const rawTenants = Array.isArray(response.data?.tenants) ? response.data.tenants : response.data;
    return Array.isArray(rawTenants) ? rawTenants.map(normalizeTenant) : [];
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function createTenant(input: CreateTenantInput): Promise<PlatformTenant> {
  try {
    const response = await api.post('/v1/admin/tenants', input);
    return normalizeTenant(response.data?.tenant ?? response.data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}
