import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTenant, DEFAULT_BRANDING } from '@/context/TenantContext';

/**
 * Stub recruiter sign-in.
 *
 * The real flow per LLD is Microsoft Entra External ID OIDC PKCE — that ships
 * in a dedicated PR. This page exists so the ProtectedRoute gate has somewhere
 * to send unauthenticated users, and so engineering / demo can keep working
 * end-to-end while Entra is being wired.
 *
 * What this stub does:
 *   - Populates AuthContext with a demo user + token
 *   - Populates TenantContext with the configured default tenant
 *   - Bounces back to the originally requested route (or /dashboard)
 *
 * It is NOT secure — anyone visiting /login can click through. Do not deploy
 * to prod without the Entra replacement.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { setTenant } = useTenant();

  const fromState = location.state as { from?: { pathname: string } } | null;
  const redirectTo = fromState?.from?.pathname ?? '/dashboard';

  function handleStubLogin() {
    login('dev-stub-token', {
      id: 'demo-recruiter-001',
      email: 'demo@navsan.io',
      name: 'Demo Recruiter',
    });
    // No literal tenant fallback — the same anti-pattern we just removed from
    // api.ts. If VITE_DEFAULT_TENANT_ID isn't configured locally, downstream
    // requests will surface the missing-tenant error instead of silently
    // routing to the wrong tenant DB.
    const tenantId = import.meta.env.VITE_DEFAULT_TENANT_ID?.trim() ?? '';
    setTenant({
      id: tenantId,
      name: tenantId || 'Tenant not configured',
      branding: DEFAULT_BRANDING,
    });
    navigate(redirectTo, { replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-6">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
            Talent Bridge
          </p>
          <h1 className="text-2xl font-semibold text-[var(--color-foreground)]">
            Recruiter sign-in
          </h1>
          <p className="text-sm text-[var(--color-muted)]">
            Sign in to access the hiring workspace.
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-100">
          <p className="font-semibold uppercase tracking-wider text-amber-800">
            Development build
          </p>
          <p className="mt-1">
            Microsoft Entra External ID sign-in lands in a follow-up PR. Until
            then, the button below grants a demo session for engineering and
            review use only.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStubLogin}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--color-cta)]"
        >
          Continue as Demo Recruiter
        </button>
      </div>
    </main>
  );
}
