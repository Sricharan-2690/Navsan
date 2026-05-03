import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { loginDestinationForRole, type LoginRole } from '@/features/auth/routing';
import { useTenant } from '@/features/tenant/TenantContext';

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
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-[11px] font-black text-white shadow-[0_16px_34px_-18px_rgba(249,115,22,0.9)]">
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

  const loginAs = (role: LoginRole) => {
    login({ role });
    navigate(loginDestinationForRole(role, redirectTo), { replace: true });
  };

  if (isAuthenticated) {
    const role = user?.role === 'super_admin' ? 'super_admin' : 'recruiter';
    return <Navigate to={loginDestinationForRole(role, redirectTo)} replace />;
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(circle_at_28%_30%,rgba(255,255,255,0.72),transparent_28%),linear-gradient(120deg,rgba(255,255,255,0.4),transparent_55%)]"
        />
        <div className="relative">
          <Wordmark tenantName={tenant?.name} />
        </div>

        <div className="relative max-w-sm pb-8">
          <p className="text-sm font-semibold text-muted">You can easily</p>
          <h1 className="mt-4 text-[2rem] font-medium leading-tight tracking-tight text-ink">
            Hire smarter and screen
            <br />
            for signal, not keywords.
          </h1>
        </div>
      </section>

      <section className="login-panel">
        <div className="w-full max-w-md">
          <div className="login-mobile-wordmark mb-9">
            <Wordmark tenantName={tenant?.name} />
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">Welcome back</h2>
            <p className="mt-3 text-base leading-6 text-muted">Sign in to access your hiring workspace.</p>

            <button
              aria-label="Sign in with Microsoft"
              className="tb-focus mt-8 inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink shadow-sm transition hover:border-accent-line hover:bg-accent-soft"
              onClick={() => loginAs('recruiter')}
              type="button"
            >
              <MicrosoftLogo />
              Sign in with Microsoft
            </button>

            <p className="mt-6 text-xs text-muted">
              Need access?{' '}
              <a
                className="inline-flex items-center gap-1 font-semibold text-ink transition hover:text-accent-hover"
                href="mailto:admin@workspace.local"
              >
                Contact your workspace admin
                <ArrowRight className="h-3 w-3" />
              </a>
            </p>

            <div className="mt-10 border-t border-line pt-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-muted">Development build</p>
              <p className="mt-4 max-w-sm text-sm leading-6 text-muted">
                Microsoft Entra External ID lands in a follow-up PR. Until then, use the local dev escape below.
              </p>
              <div className="mt-4 flex flex-col items-start gap-3">
                <button
                  className="tb-focus inline-flex items-center gap-1.5 text-sm font-semibold text-accent-hover transition hover:text-accent"
                  onClick={() => loginAs('recruiter')}
                  type="button"
                >
                  Continue as dev recruiter
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  className="tb-focus inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-ink"
                  onClick={() => loginAs('super_admin')}
                  type="button"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Platform admin
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <p className="login-footer">© 2026 Talent Bridge</p>
        </div>
      </section>
    </main>
  );
}
