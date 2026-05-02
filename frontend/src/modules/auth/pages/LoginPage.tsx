import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTenant, DEFAULT_BRANDING } from '@/context/TenantContext';

/**
 * Recruiter sign-in.
 *
 * Real flow per LLD is Microsoft Entra External ID OIDC PKCE — when that lands,
 * only `handleSignIn` swaps. The dev escape link below stays gated to
 * `import.meta.env.DEV` so prod builds never expose it.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { setTenant } = useTenant();

  const fromState = location.state as { from?: { pathname: string } } | null;
  const redirectTo = fromState?.from?.pathname ?? '/jobs';

  function completeStubSession() {
    login('dev-stub-token', {
      id: 'demo-recruiter-001',
      email: 'demo@navsan.io',
      name: 'Demo Recruiter',
    });
    const tenantId = import.meta.env.VITE_DEFAULT_TENANT_ID?.trim() ?? '';
    setTenant({
      id: tenantId,
      name: tenantId || 'Tenant not configured',
      branding: DEFAULT_BRANDING,
    });
    navigate(redirectTo, { replace: true });
  }

  function handleSignIn() {
    // TODO: replace with Entra External ID PKCE redirect when wired.
    completeStubSession();
  }

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
      <BrandPanel />

      <section className="relative flex items-center justify-center bg-[var(--color-background)] px-6 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-2 lg:hidden">
            <Wordmark />
          </div>

          <h1 className="text-heading-page text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-body-sm text-muted">
            Sign in to access your hiring workspace.
          </p>

          <button
            type="button"
            onClick={handleSignIn}
            aria-label="Sign in with Microsoft"
            className="mt-8 inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground shadow-sm transition hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-primary-soft)]/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <MicrosoftLogo />
            Sign in with Microsoft
          </button>

          <p className="mt-6 text-xs text-muted">
            Need access?{' '}
            <a
              href="mailto:admin@navsan.io?subject=Talent%20Bridge%20access%20request"
              className="font-semibold text-foreground transition-colors hover:text-[var(--color-primary)]"
            >
              Contact your workspace admin
              <ArrowRight className="ml-0.5 inline-block h-3 w-3 align-[-1px]" />
            </a>
          </p>

          {/*
            SECURITY: Do NOT remove this `import.meta.env.DEV` gate until the
            real Microsoft Entra External ID OIDC flow ships in `handleSignIn`.
            Vite tree-shakes this whole block out of production builds; removing
            the gate would re-introduce the "anyone visiting /login can click
            through" bug that the LoginPage docstring warns about. See
            `reference_lld_auth_flow.md` for the planned Entra rollout.
          */}
          {import.meta.env.DEV && (
            <div className="mt-10 border-t border-border pt-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
                Development build
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Microsoft Entra External ID lands in a follow-up PR. Until then,
                use the dev escape below.
              </p>
              <button
                type="button"
                onClick={completeStubSession}
                aria-label="Continue without authentication (development only)"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:text-[var(--color-cta)]"
              >
                Continue without auth
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <p className="absolute bottom-6 right-6 text-[11px] text-muted">
          © {new Date().getFullYear()} Talent Bridge
        </p>
      </section>
    </main>
  );
}

function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-14 xl:px-16">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[#fbf7f2] dark:bg-[#1a1612]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute right-[-8%] top-[28%] h-[44rem] w-[44rem] rounded-full bg-[#f97316] opacity-55 blur-[140px] dark:opacity-30" />
        <div className="absolute right-[18%] top-[8%] h-[30rem] w-[30rem] rounded-full bg-[#fda4af] opacity-55 blur-[130px] dark:opacity-25" />
        <div className="absolute right-[-4%] bottom-[-8%] h-[28rem] w-[28rem] rounded-full bg-[#fed7aa] opacity-65 blur-[120px] dark:opacity-20" />
      </div>

      <div className="flex items-center gap-2">
        <Wordmark />
      </div>

      <div className="max-w-xl">
        <p className="text-body-sm font-medium text-muted">You can easily</p>
        <h2 className="mt-3 text-display-lg text-foreground">
          Hire smarter and screen
          <br />
          for signal — not keywords.
        </h2>
      </div>
    </aside>
  );
}

function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-primary)] text-white shadow-sm">
        <span className="text-sm font-black">tb</span>
      </span>
      <span className="text-sm font-bold uppercase tracking-[0.22em] text-foreground">
        Talent Bridge
      </span>
    </span>
  );
}

function MicrosoftLogo() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 23 23"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path fill="#f25022" d="M0 0h11v11H0z" />
      <path fill="#7fba00" d="M12 0h11v11H12z" />
      <path fill="#00a4ef" d="M0 12h11v11H12z" />
      <path fill="#ffb900" d="M12 12h11v11H12z" />
    </svg>
  );
}
