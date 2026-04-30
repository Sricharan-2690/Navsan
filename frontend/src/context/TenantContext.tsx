import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type TenantBranding = {
  primaryColor: string;
  ctaColor: string;
};

export type Tenant = {
  id: string;
  name: string;
  branding: TenantBranding;
};

type TenantContextValue = {
  tenant: Tenant | null;
  setTenant: (tenant: Tenant | null) => void;
};

const TenantContext = createContext<TenantContextValue | undefined>(undefined);

export const DEFAULT_BRANDING: TenantBranding = {
  primaryColor: '#f97316',
  ctaColor: '#ea580c',
};

/** Sets tenant hues on :root; primary-soft alpha follows light vs dark for contrast on fills. */
export function applyBrandingToDocument(branding: TenantBranding) {
  const root = document.documentElement;
  const isDark = root.classList.contains('dark');
  root.style.setProperty('--color-primary', branding.primaryColor);
  root.style.setProperty('--color-cta', branding.ctaColor);
  const soft =
    branding.primaryColor.length === 7
      ? `${branding.primaryColor}${isDark ? '40' : '26'}`
      : branding.primaryColor;
  root.style.setProperty('--color-primary-soft', soft);
}

function initialTenantFromEnv(): Tenant | null {
  const id = import.meta.env.VITE_DEFAULT_TENANT_ID?.trim();
  if (!id) return null;
  return {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    branding: DEFAULT_BRANDING,
  };
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenantState] = useState<Tenant | null>(initialTenantFromEnv);

  const setTenant = useCallback((next: Tenant | null) => {
    setTenantState(next);
  }, []);

  useEffect(() => {
    applyBrandingToDocument(tenant?.branding ?? DEFAULT_BRANDING);
  }, [tenant]);

  const value = useMemo(() => ({ tenant, setTenant }), [tenant, setTenant]);

  return (
    <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
  );
}

export function useTenant(): TenantContextValue {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used within TenantProvider');
  }
  return ctx;
}
