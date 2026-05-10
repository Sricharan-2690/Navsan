import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { loginDestinationForRole, type LoginRole } from '@/features/auth/routing';
import { useTenant } from '@/features/tenant/TenantContext';
import { cn } from '@/shared/ui/cn';

function readRedirect(search: string): string {
  const params = new URLSearchParams(search);
  const from = params.get('from');
  return from?.startsWith('/') ? from : '/jobs';
}

function MicrosoftLogo() {
  return (
    <svg aria-hidden height="18" viewBox="0 0 23 23" width="18" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 0h11v11H0z" fill="#f25022" />
      <path d="M12 0h11v11H12z" fill="#7fba00" />
      <path d="M0 12h11v11H0z" fill="#00a4ef" />
      <path d="M12 12h11v11H12z" fill="#ffb900" />
    </svg>
  );
}

function Wordmark({ tenantName }: { tenantName?: string }) {
  const displayName = tenantName || 'Talent Bridge';
  const initials = displayName === 'Talent Bridge' ? 'tb' : displayName.slice(0, 2).toLowerCase();

  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-[11px] font-black text-accent-ink shadow-[0_16px_34px_-18px_rgba(249,115,22,0.9)]">
        {initials}
      </span>
      <span className="text-xs font-black uppercase tracking-[0.3em] text-ink">{displayName}</span>
    </span>
  );
}

export function LoginPage() {
  const { isAuthenticated, login, user } = useAuth();
  const { tenant } = useTenant();
  const location = useLocation();
  const navigate = useNavigate();
  const redirectTo = readRedirect(location.search);
  const isDev = import.meta.env.DEV;

  const loginAs = (role: LoginRole) => {
    login({ role });
    navigate(loginDestinationForRole(role, redirectTo), { replace: true });
  };

  if (isAuthenticated) {
    const role = user?.role === 'super_admin' ? 'super_admin' : 'recruiter';
    return <Navigate to={loginDestinationForRole(role, redirectTo)} replace />;
  }

  const tenantName = tenant?.name || 'Talent Bridge';

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden bg-accent-soft px-12 py-16 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_28%,var(--tb-accent-line)_0%,transparent_42%),radial-gradient(circle_at_82%_78%,var(--tb-surface-2)_0%,transparent_45%)] opacity-90"
        />
        <div className="relative">
          <Wordmark tenantName={tenant?.name} />
        </div>
        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-line bg-surface/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent-700">
            <Sparkles className="h-3 w-3" />
            Hiring workspace
          </span>
          <h1 className="mt-5 text-[32px] font-semibold leading-[1.15] tracking-tight text-ink">
            Hire with the AI.
            <br />
            Decide as a human.
          </h1>
          <p className="mt-4 max-w-sm text-[14px] leading-6 text-muted">
            Resume signal, structured Stage 2 interviews, and a recruiter-led decision in every loop. Your call, every time.
          </p>
        </div>
        <div className="relative grid gap-3 text-[13px] text-muted">
          <FeatureRow text="Two-stage screening — never decisions without a recruiter." />
          <FeatureRow text="GDPR + DPDPA aware audit trail on every application." />
          <FeatureRow text="Tenant-isolated workspaces with per-org branding." />
        </div>
      </aside>

      <section className="flex items-center justify-center px-6 py-16 sm:px-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-10 lg:hidden">
            <Wordmark tenantName={tenant?.name} />
          </div>

          <div className="rounded-2xl border border-line bg-surface p-8 shadow-sm sm:p-10">
            <h2 className="text-[22px] font-semibold tracking-tight text-ink">Welcome back</h2>
            <p className="mt-2 text-[14px] leading-6 text-muted">
              Sign in to {tenantName}'s hiring workspace.
            </p>

            <button
              aria-label="Sign in with Microsoft"
              className="tb-focus mt-7 inline-flex h-11 w-full items-center justify-center gap-3 rounded-md border border-accent bg-accent px-4 text-[14px] font-semibold text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover"
              onClick={() => loginAs('recruiter')}
              type="button"
            >
              <MicrosoftLogo />
              Sign in with Microsoft
            </button>

            <p className="mt-4 text-[12.5px] leading-5 text-muted">
              Microsoft Entra External ID lands in a follow-up.{' '}
              <a
                className="font-semibold text-ink transition hover:text-accent-hover"
                href="mailto:admin@workspace.local"
              >
                Need access?
              </a>
            </p>

            {isDev ? <DevRolePicker onLogin={loginAs} /> : null}
          </div>

          <p className="mt-6 text-center text-[11.5px] text-muted">
            © 2026 {tenantName}. Hiring decisions stay human.
          </p>
        </div>
      </section>
    </main>
  );
}

function FeatureRow({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-good-50 text-good-700">
        <span className="block h-1.5 w-1.5 rounded-full bg-good" />
      </span>
      <span>{text}</span>
    </div>
  );
}

function DevRolePicker({ onLogin }: { onLogin: (role: LoginRole) => void }) {
  return (
    <div className="mt-7 border-t border-line pt-6">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-muted">Dev mode</span>
        <span className="rounded-sm border border-accent-line bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-700">
          local only
        </span>
      </div>
      <p className="mt-3 text-[12.5px] leading-5 text-muted">
        Pick a role to skip the auth flow during development.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-md bg-surface-2 p-1">
        <RoleSegment
          icon={<ArrowRight className="h-3.5 w-3.5" />}
          label="Recruiter"
          onClick={() => onLogin('recruiter')}
        />
        <RoleSegment
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
          label="Super admin"
          onClick={() => onLogin('super_admin')}
        />
      </div>
    </div>
  );
}

function RoleSegment({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'tb-focus inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-2 text-[13px] font-medium text-muted transition hover:bg-surface hover:text-ink hover:shadow-sm',
      )}
    >
      {icon}
      {label}
    </button>
  );
}
