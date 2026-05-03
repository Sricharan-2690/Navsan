import { useAuth } from '@/features/auth/AuthContext';
import { useTenant } from '@/features/tenant/TenantContext';

export function SettingsAccountPage() {
  const { user } = useAuth();
  const { tenant } = useTenant();
  return (
    <section>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Account</h1>
        <p className="mt-1 text-sm text-muted">Current dev session and tenant context.</p>
      </div>
      <dl className="grid gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-2">
        {[
          ['User', user?.name],
          ['Email', user?.email],
          ['Role', user?.role],
          ['Tenant', tenant?.id],
        ].map(([label, value]) => (
          <div className="bg-surface p-4" key={label}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 text-sm font-medium">{value ?? 'Not set'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
