import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, Database, Loader2, Plus, Search, X } from 'lucide-react';
import { createTenant, listTenants, type CreateTenantInput, type PlatformTenant } from '@/features/admin/services/adminApi';
import { useAuth } from '@/features/auth/AuthContext';
import { Button } from '@/shared/ui/Button';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { StatusChip } from '@/shared/ui/StatusChip';
import { cn } from '@/shared/ui/cn';
import { formatDate } from '@/shared/lib/format';

type FormState = {
  name: string;
  subdomain: string;
  dbName: string;
  plan: 'standard' | 'enterprise';
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string;
};

const initialForm: FormState = {
  name: '',
  subdomain: '',
  dbName: '',
  plan: 'standard',
  primaryColor: '#f97316',
  secondaryColor: '#0f172a',
  logoUrl: '',
};

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

function dbNameFromSubdomain(value: string) {
  const slug = slugify(value).replace(/-/g, '_');
  return slug ? `tenant_${slug}` : '';
}

function validateForm(form: FormState) {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (!form.name.trim()) errors.name = 'Tenant name is required.';
  if (!slugify(form.subdomain)) errors.subdomain = 'Subdomain is required.';
  if (!form.dbName.trim()) errors.dbName = 'Database name is required.';
  if (!/^#[0-9a-fA-F]{6}$/.test(form.primaryColor)) errors.primaryColor = 'Use a valid hex color.';
  if (!/^#[0-9a-fA-F]{6}$/.test(form.secondaryColor)) errors.secondaryColor = 'Use a valid hex color.';
  return errors;
}

function toPayload(form: FormState): CreateTenantInput {
  return {
    name: form.name.trim(),
    subdomain: slugify(form.subdomain),
    db_name: form.dbName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'),
    plan: form.plan,
    primary_color: form.primaryColor,
    secondary_color: form.secondaryColor,
    logo_url: form.logoUrl.trim() || undefined,
  };
}

function TenantMetric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border-l border-line pl-4">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-ink">{value}</dd>
    </div>
  );
}

function TenantRow({ tenant }: { tenant: PlatformTenant }) {
  const url = `${tenant.subdomain}.talentbridge.io`;
  return (
    <tr className="transition hover:bg-accent-soft">
      <td className="px-4 py-4">
        <div className="flex items-center gap-3">
          <div
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-xs font-semibold text-white"
            style={{ backgroundColor: tenant.branding.primaryColor || '#f97316' }}
          >
            {tenant.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-medium text-ink">{tenant.name}</div>
            <div className="mt-1 font-mono text-xs text-muted">{url}</div>
          </div>
        </div>
      </td>
      <td className="px-4 py-4">
        <StatusChip value={tenant.status} />
      </td>
      <td className="px-4 py-4 text-sm text-muted">
        <div className="font-medium text-ink">{tenant.plan || tenant.billing.planType || 'standard'}</div>
        <div className="mt-1">{tenant.billing.billingCycle || 'monthly'}</div>
      </td>
      <td className="px-4 py-4">
        <div className="inline-flex items-center gap-2 rounded-md border border-line bg-raised px-2 py-1 font-mono text-xs text-muted">
          <Database className="h-3.5 w-3.5" />
          {tenant.dbName}
        </div>
      </td>
      <td className="px-4 py-4 text-sm text-muted">{formatDate(tenant.createdAt)}</td>
    </tr>
  );
}

function OnboardingPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const errors = validateForm(form);
  const hasErrors = Object.keys(errors).length > 0;

  const mutation = useMutation({
    mutationFn: createTenant,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['platform-tenants'] });
      setForm(initialForm);
      setSubmitted(false);
      onClose();
    },
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => {
      if (key === 'subdomain') {
        const subdomain = slugify(String(value));
        return { ...current, subdomain, dbName: current.dbName || dbNameFromSubdomain(subdomain) };
      }
      return { ...current, [key]: value };
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    mutation.mutate(toPayload(form));
  }

  return (
    <div
      className={cn(
        'fixed inset-y-0 right-0 z-30 w-full max-w-xl border-l border-line bg-surface shadow-[-24px_0_60px_-28px_rgba(15,23,42,0.45)] transition-transform duration-200',
        open ? 'translate-x-0' : 'translate-x-full',
      )}
      aria-hidden={!open}
    >
      <form className="flex h-full flex-col" onSubmit={submit}>
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">New tenant</p>
            <h2 className="mt-1 text-xl font-semibold text-ink">Provision workspace</h2>
            <p className="mt-2 text-sm text-muted">Creates the master tenant record, tenant database, billing row, and default branding.</p>
          </div>
          <Button icon={<X className="h-4 w-4" />} variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {mutation.isError ? <ErrorBlock message={mutation.error.message} /> : null}

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-ink">Company identity</legend>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Tenant name</span>
              <input
                className="tb-focus mt-2 h-10 w-full rounded-md border border-line bg-raised px-3 text-sm outline-none"
                onChange={(event) => update('name', event.target.value)}
                placeholder="Acme India"
                value={form.name}
              />
              {submitted && errors.name ? <span className="mt-1 block text-xs text-bad">{errors.name}</span> : null}
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Subdomain</span>
                <input
                  className="tb-focus mt-2 h-10 w-full rounded-md border border-line bg-raised px-3 font-mono text-sm outline-none"
                  onChange={(event) => update('subdomain', event.target.value)}
                  placeholder="acme"
                  value={form.subdomain}
                />
                {submitted && errors.subdomain ? <span className="mt-1 block text-xs text-bad">{errors.subdomain}</span> : null}
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Database</span>
                <input
                  className="tb-focus mt-2 h-10 w-full rounded-md border border-line bg-raised px-3 font-mono text-sm outline-none"
                  onChange={(event) => update('dbName', event.target.value)}
                  placeholder="tenant_acme"
                  value={form.dbName}
                />
                {submitted && errors.dbName ? <span className="mt-1 block text-xs text-bad">{errors.dbName}</span> : null}
              </label>
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-ink">Plan and branding</legend>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Plan</span>
              <select
                className="tb-focus mt-2 h-10 w-full rounded-md border border-line bg-raised px-3 text-sm outline-none"
                onChange={(event) => update('plan', event.target.value as FormState['plan'])}
                value={form.plan}
              >
                <option value="standard">Standard</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Primary color</span>
                <div className="mt-2 flex h-10 overflow-hidden rounded-md border border-line bg-raised">
                  <input
                    className="h-full w-12 border-0 bg-transparent p-1"
                    onChange={(event) => update('primaryColor', event.target.value)}
                    type="color"
                    value={form.primaryColor}
                  />
                  <input
                    className="tb-focus min-w-0 flex-1 bg-transparent px-3 font-mono text-sm outline-none"
                    onChange={(event) => update('primaryColor', event.target.value)}
                    value={form.primaryColor}
                  />
                </div>
                {submitted && errors.primaryColor ? <span className="mt-1 block text-xs text-bad">{errors.primaryColor}</span> : null}
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Secondary color</span>
                <div className="mt-2 flex h-10 overflow-hidden rounded-md border border-line bg-raised">
                  <input
                    className="h-full w-12 border-0 bg-transparent p-1"
                    onChange={(event) => update('secondaryColor', event.target.value)}
                    type="color"
                    value={form.secondaryColor}
                  />
                  <input
                    className="tb-focus min-w-0 flex-1 bg-transparent px-3 font-mono text-sm outline-none"
                    onChange={(event) => update('secondaryColor', event.target.value)}
                    value={form.secondaryColor}
                  />
                </div>
                {submitted && errors.secondaryColor ? <span className="mt-1 block text-xs text-bad">{errors.secondaryColor}</span> : null}
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Logo URL</span>
              <input
                className="tb-focus mt-2 h-10 w-full rounded-md border border-line bg-raised px-3 text-sm outline-none"
                onChange={(event) => update('logoUrl', event.target.value)}
                placeholder="https://..."
                value={form.logoUrl}
              />
            </label>
          </fieldset>

          <div className="rounded-md border border-line bg-raised p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-md text-sm font-semibold text-white" style={{ backgroundColor: form.primaryColor }}>
                {(form.name || 'TN').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-medium text-ink">{form.name || 'Tenant preview'}</div>
                <div className="mt-1 font-mono text-xs text-muted">{form.subdomain || 'subdomain'}.talentbridge.io</div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={mutation.isPending} icon={mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} type="submit" variant="primary">
            Provision tenant
          </Button>
        </div>
      </form>
    </div>
  );
}

export function TenantsAdminPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const tenantsQuery = useQuery({
    queryKey: ['platform-tenants'],
    queryFn: listTenants,
    enabled: user?.role === 'super_admin',
  });

  const tenants = tenantsQuery.data ?? [];
  const filteredTenants = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return tenants;
    return tenants.filter((tenant) =>
      [tenant.name, tenant.subdomain, tenant.dbName, tenant.plan, tenant.status].join(' ').toLowerCase().includes(term),
    );
  }, [search, tenants]);

  const activeCount = tenants.filter((tenant) => tenant.status === 'active').length;
  const failedCount = tenants.filter((tenant) => tenant.status === 'provisioning_failed').length;

  if (user?.role !== 'super_admin') {
    return (
      <ErrorBlock message="This workspace is restricted to platform super admins." />
    );
  }

  return (
    <section>
      <div className="mb-6 flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Master admin</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">Tenant onboarding</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Provision company workspaces, verify database isolation, and keep branding and billing basics visible from one operator view.
          </p>
        </div>
        <Button icon={<Plus className="h-4 w-4" />} variant="primary" onClick={() => setIsPanelOpen(true)}>
          New tenant
        </Button>
      </div>

      <dl className="mb-6 grid gap-5 sm:grid-cols-3">
        <TenantMetric label="Total tenants" value={tenants.length} />
        <TenantMetric label="Active" value={activeCount} />
        <TenantMetric label="Needs recovery" value={failedCount} />
      </dl>

      <div className="mb-4 flex max-w-md items-center gap-2 rounded-md border border-line bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input
          className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search tenants, subdomains, databases"
          value={search}
        />
      </div>

      {tenantsQuery.isLoading ? <LoadingBlock label="Loading tenants" /> : null}
      {tenantsQuery.isError ? (
        <ErrorBlock message={tenantsQuery.error.message} onRetry={() => void tenantsQuery.refetch()} />
      ) : null}
      {!tenantsQuery.isLoading && !tenantsQuery.isError && filteredTenants.length === 0 ? (
        <EmptyBlock
          action={<Button icon={<Building2 className="h-4 w-4" />} variant="primary" onClick={() => setIsPanelOpen(true)}>Provision first tenant</Button>}
          detail="Create a tenant to generate the isolated database, default billing row, and branded workspace."
          title="No tenants found"
        />
      ) : null}

      {filteredTenants.length > 0 ? (
        <div className="overflow-hidden rounded-md border border-line bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-raised text-xs font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Tenant</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Database</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredTenants.map((tenant) => (
                <TenantRow key={tenant.id} tenant={tenant} />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="mt-5 flex items-center gap-2 text-xs text-muted">
        <CheckCircle2 className="h-4 w-4 text-good" />
        Provisioning writes to the master database and creates the tenant database before exposing the workspace.
      </div>

      <OnboardingPanel open={isPanelOpen} onClose={() => setIsPanelOpen(false)} />
    </section>
  );
}
