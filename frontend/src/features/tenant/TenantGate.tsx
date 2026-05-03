import { Building2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useTenant } from '@/features/tenant/TenantContext';

export function TenantGate({ children }: { children: React.ReactNode }) {
  const { tenant } = useTenant();
  const location = useLocation();
  if (
    tenant ||
    location.pathname.startsWith('/platform') ||
    location.pathname === '/settings/account' ||
    location.pathname === '/login'
  ) {
    return <>{children}</>;
  }
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6">
      <section className="w-full max-w-lg rounded-md border border-line bg-surface p-6">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-raised text-accent">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-ink">Tenant is not configured</h1>
            <p className="mt-1 text-sm text-muted">
              Set `VITE_DEFAULT_TENANT_ID` for local development, or open the app from a tenant subdomain.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
