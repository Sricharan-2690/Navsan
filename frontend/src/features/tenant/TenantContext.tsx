import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Tenant } from '@/shared/types/domain';
import { DEFAULT_BRANDING, resolveTenantId, tenantFromId } from '@/features/tenant/tenantResolution';
import { setApiRuntime } from '@/shared/api/runtime';

type TenantContextValue = {
  tenant: Tenant | null;
  setTenant: (tenant: Tenant | null) => void;
};

const TenantContext = createContext<TenantContextValue | undefined>(undefined);
const STORAGE_KEY = 'tb.v2.tenant';

function readStoredTenant(): Tenant | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Tenant) : null;
  } catch {
    return null;
  }
}

function writeStoredTenant(tenant: Tenant | null) {
  try {
    if (tenant) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(tenant));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* session storage may be unavailable */
  }
}

function initialTenant(): Tenant | null {
  if (typeof window === 'undefined') return null;
  const stored = readStoredTenant();
  if (stored?.id) return stored;
  const id = resolveTenantId(import.meta.env.VITE_DEFAULT_TENANT_ID, window.location.hostname);
  return id ? tenantFromId(id) : null;
}

function applyBranding(tenant: Tenant | null) {
  const root = document.documentElement;
  const branding = tenant?.branding ?? DEFAULT_BRANDING;
  root.style.setProperty('--tb-accent', branding.primaryColor);
  root.style.setProperty('--tb-accent-hover', branding.secondaryColor || branding.primaryColor);
  root.style.setProperty('--tb-accent-soft', `color-mix(in srgb, ${branding.primaryColor} 8%, white)`);
  root.style.setProperty('--tb-accent-line', `color-mix(in srgb, ${branding.primaryColor} 30%, white)`);
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenantState] = useState<Tenant | null>(() => initialTenant());

  const setTenant = (next: Tenant | null) => {
    setTenantState(next);
    writeStoredTenant(next);
  };

  useEffect(() => {
    applyBranding(tenant);
    setApiRuntime({ tenantId: tenant?.id ?? null });
  }, [tenant]);

  const value = useMemo(() => ({ tenant, setTenant }), [tenant]);
  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const value = useContext(TenantContext);
  if (!value) throw new Error('useTenant must be used inside TenantProvider');
  return value;
}
