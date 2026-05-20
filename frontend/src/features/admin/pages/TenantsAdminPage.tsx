import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Database, Loader2, Plus, Search, X } from 'lucide-react';
import { createTenant, listTenants, type CreateTenantInput, type PlatformTenant } from '@/features/admin/services/adminApi';
import { useAuth } from '@/features/auth/AuthContext';
import { Button } from '@/shared/ui/Button';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { StatusChip } from '@/shared/ui/StatusChip';
import { formatDate } from '@/shared/lib/format';

type FormState = {
  name: string;
  subdomain: string;
  dbName: string;
  plan: 'standard' | 'enterprise';
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string;
  websiteUrl: string;
  linkedinUrl: string;
};

const initialForm: FormState = {
  name: '',
  subdomain: '',
  dbName: '',
  plan: 'standard',
  primaryColor: '#f97316',
  secondaryColor: '#0f172a',
  logoUrl: '',
  websiteUrl: '',
  linkedinUrl: '',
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
    website_url: form.websiteUrl.trim() || undefined,
    linkedin_url: form.linkedinUrl.trim() || undefined,
  };
}

function TenantTile({ tenant }: { tenant: PlatformTenant }) {
  const url = `${tenant.subdomain}.talentbridge.io`;
  const primary = tenant.branding.primaryColor || 'var(--tb-accent)';
  const initials = tenant.name.slice(0, 2).toUpperCase();
  const planLabel = tenant.plan || tenant.billing.planType || 'standard';

  return (
    <article className="group relative flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-accent-line hover:bg-accent-soft/40">
      <header className="flex items-start gap-3">
        <div
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[13px] font-semibold text-white"
          style={{ backgroundColor: primary }}
          aria-hidden
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold leading-tight tracking-tight text-ink">
            {tenant.name}
          </h3>
          <p className="mt-0.5 truncate font-mono text-[11.5px] text-muted">{url}</p>
        </div>
        <StatusChip value={tenant.status} />
      </header>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 text-[12.5px]">
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Plan</dt>
          <dd className="mt-1 font-medium capitalize text-ink">{planLabel}</dd>
        </div>
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Cycle</dt>
          <dd className="mt-1 font-medium capitalize text-ink">{tenant.billing.billingCycle || 'monthly'}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Database</dt>
          <dd className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-[11.5px] text-muted">
            <Database className="h-3 w-3" />
            {tenant.dbName || '—'}
          </dd>
        </div>
      </dl>

      <footer className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11.5px] text-muted">
        <span>Created {formatDate(tenant.createdAt)}</span>
        <span
          className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-line"
          style={{ backgroundColor: primary }}
          aria-label="Primary brand color"
        />
      </footer>
    </article>
  );
}

function NewTenantModal({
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

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-[color-mix(in_srgb,var(--tb-ink)_45%,transparent)] px-4 py-8 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-tenant-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(15,23,42,0.55)]"
        onSubmit={submit}
      >
        <div className="flex items-start justify-between border-b border-line px-6 py-5">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-accent-700">New tenant</p>
            <h2 id="new-tenant-title" className="mt-1.5 text-[20px] font-semibold tracking-tight text-ink">
              Provision workspace
            </h2>
            <p className="mt-1.5 text-[13px] leading-5 text-muted">
              Creates the master record, isolated database, billing row, and default branding.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="tb-focus grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-muted transition hover:border-accent-line hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {mutation.isError ? <ErrorBlock message={mutation.error.message} /> : null}

          <Fieldset legend="Company identity">
            <FormField label="Tenant name" error={submitted ? errors.name : undefined}>
              <input
                className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 text-[14px] text-ink outline-none"
                onChange={(e) => update('name', e.target.value)}
                placeholder="Acme India"
                value={form.name}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Subdomain" error={submitted ? errors.subdomain : undefined}>
                <input
                  className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-[14px] text-ink outline-none"
                  onChange={(e) => update('subdomain', e.target.value)}
                  placeholder="acme"
                  value={form.subdomain}
                />
              </FormField>
              <FormField label="Database" error={submitted ? errors.dbName : undefined}>
                <input
                  className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-[14px] text-ink outline-none"
                  onChange={(e) => update('dbName', e.target.value)}
                  placeholder="tenant_acme"
                  value={form.dbName}
                />
              </FormField>
            </div>
          </Fieldset>

          <Fieldset legend="Plan and branding">
            <FormField label="Plan">
              <select
                className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 text-[14px] text-ink outline-none"
                onChange={(e) => update('plan', e.target.value as FormState['plan'])}
                value={form.plan}
              >
                <option value="standard">Standard</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Primary color" error={submitted ? errors.primaryColor : undefined}>
                <div className="flex h-10 overflow-hidden rounded-md border border-line bg-surface">
                  <input
                    className="h-full w-12 border-0 bg-transparent p-1"
                    onChange={(e) => update('primaryColor', e.target.value)}
                    type="color"
                    value={form.primaryColor}
                    aria-label="Primary color picker"
                  />
                  <input
                    className="tb-focus min-w-0 flex-1 bg-transparent px-3 font-mono text-[14px] text-ink outline-none"
                    onChange={(e) => update('primaryColor', e.target.value)}
                    value={form.primaryColor}
                    aria-label="Primary color hex"
                  />
                </div>
              </FormField>
              <FormField label="Secondary color" error={submitted ? errors.secondaryColor : undefined}>
                <div className="flex h-10 overflow-hidden rounded-md border border-line bg-surface">
                  <input
                    className="h-full w-12 border-0 bg-transparent p-1"
                    onChange={(e) => update('secondaryColor', e.target.value)}
                    type="color"
                    value={form.secondaryColor}
                    aria-label="Secondary color picker"
                  />
                  <input
                    className="tb-focus min-w-0 flex-1 bg-transparent px-3 font-mono text-[14px] text-ink outline-none"
                    onChange={(e) => update('secondaryColor', e.target.value)}
                    value={form.secondaryColor}
                    aria-label="Secondary color hex"
                  />
                </div>
              </FormField>
            </div>
            <FormField label="Logo URL" hint="optional">
              <input
                className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 text-[14px] text-ink outline-none"
                onChange={(e) => update('logoUrl', e.target.value)}
                placeholder="https://..."
                value={form.logoUrl}
              />
            </FormField>
            <FormField label="Website URL" hint="optional">
              <input
                className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 text-[14px] text-ink outline-none"
                onChange={(e) => update('websiteUrl', e.target.value)}
                placeholder="https://acme.com"
                value={form.websiteUrl}
              />
            </FormField>
            <FormField label="LinkedIn URL" hint="optional">
              <input
                className="tb-focus h-10 w-full rounded-md border border-line bg-surface px-3 text-[14px] text-ink outline-none"
                onChange={(e) => update('linkedinUrl', e.target.value)}
                placeholder="https://linkedin.com/company/acme"
                value={form.linkedinUrl}
              />
            </FormField>
          </Fieldset>

          <div className="rounded-md border border-line bg-surface-2 p-4">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-muted">Preview</p>
            <div className="mt-3 flex items-center gap-3">
              <div
                className="grid h-10 w-10 place-items-center rounded-md text-[13px] font-semibold text-white"
                style={{ backgroundColor: form.primaryColor }}
              >
                {(form.name || 'TN').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-ink">{form.name || 'Tenant preview'}</div>
                <div className="mt-0.5 font-mono text-[11.5px] text-muted">
                  {form.subdomain || 'subdomain'}.talentbridge.io
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-6 py-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={mutation.isPending}
            icon={mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            type="submit"
            variant="primary"
          >
            Provision tenant
          </Button>
        </div>
      </form>
    </div>
  );
}

function Fieldset({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-[12.5px] font-semibold tracking-tight text-ink">{legend}</legend>
      {children}
    </fieldset>
  );
}

function FormField({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-center gap-2 text-[12px] font-medium text-ink">
        {label}
        {hint ? <span className="text-[11px] font-normal text-muted">{hint}</span> : null}
      </span>
      <div className="mt-1.5">{children}</div>
      {error ? <span className="mt-1 block text-[11.5px] text-bad-700">{error}</span> : null}
    </label>
  );
}

export function TenantsAdminPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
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

  const activeCount = tenants.filter((t) => t.status === 'active').length;

  if (user?.role !== 'super_admin') {
    return (
      <div className="px-10 py-8">
        <ErrorBlock message="This workspace is restricted to platform super admins." />
      </div>
    );
  }

  return (
    <div className="px-10 py-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[13px] font-medium text-muted">Platform admin</div>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-ink">Tenants</h1>
          <p className="mt-1.5 text-[13px] text-muted">
            {activeCount} active {activeCount === 1 ? 'workspace' : 'workspaces'}
            {tenants.length !== activeCount ? ` · ${tenants.length} total` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          New tenant
        </button>
      </header>

      <div className="mb-6 flex max-w-md items-center gap-2 rounded-md border border-line bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input
          className="h-10 w-full bg-transparent text-[14px] outline-none placeholder:text-muted"
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or subdomain"
          value={search}
          aria-label="Search tenants"
        />
      </div>

      {tenantsQuery.isLoading ? <LoadingBlock label="Loading tenants" /> : null}
      {tenantsQuery.isError ? (
        <ErrorBlock message={tenantsQuery.error.message} onRetry={() => void tenantsQuery.refetch()} />
      ) : null}

      {!tenantsQuery.isLoading && !tenantsQuery.isError && filteredTenants.length === 0 ? (
        <EmptyBlock
          action={
            <Button icon={<Building2 className="h-4 w-4" />} variant="primary" onClick={() => setIsModalOpen(true)}>
              Provision first tenant
            </Button>
          }
          detail="Create a tenant to generate the isolated database, default billing row, and branded workspace."
          title={search.trim() ? 'No tenants match your search' : 'No tenants yet'}
        />
      ) : null}

      {filteredTenants.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTenants.map((tenant) => (
            <TenantTile key={tenant.id} tenant={tenant} />
          ))}
        </div>
      ) : null}

      <NewTenantModal open={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}
