import { Card } from '@/shared/ui/Card';
import { useAuth } from '@/context/AuthContext';

/**
 * Read-only identity view for the signed-in recruiter.
 *
 * TODO: wire to real `PUT /me` (and password rotation) once the user-management
 * API ships. Until then this page intentionally shows only what we already know
 * from the auth session — no fake fields, no editing controls — so we don't
 * present a UI that lies about being interactive.
 */
export function SettingsAccountPage() {
  const { user } = useAuth();
  const initial = user?.name?.[0]?.toUpperCase() ?? '?';

  return (
    <div className="mx-auto w-full max-w-[1320px] pb-10">
      <div className="mb-3 text-caption text-muted">
        Home <span className="px-1">/</span> Settings <span className="px-1">/</span>{' '}
        <span className="font-semibold text-foreground">Account</span>
      </div>

      <h1 className="text-heading-page text-foreground">Account</h1>
      <p className="mt-1.5 text-body-sm text-muted">
        Your signed-in identity. Profile editing arrives with the user-management API.
      </p>

      <div className="mt-6 space-y-4">
        <Card className="rounded-2xl p-5">
          <h2 className="text-heading-card text-foreground">User profile</h2>
          <div className="mt-4 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-white">
                {initial}
              </div>
              <div>
                <p className="font-semibold text-foreground">{user?.name ?? '—'}</p>
                <p className="text-xs text-muted">{user?.email ?? '—'}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
