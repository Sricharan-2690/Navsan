import { BriefcaseBusiness, Building2, LogOut, PlusCircle, Settings } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useTenant } from '@/features/tenant/TenantContext';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/ui/cn';

function ShellLink({
  to,
  label,
  icon,
  activeWhen,
}: {
  to: string;
  label: string;
  icon: React.ReactNode;
  activeWhen?: (pathname: string) => boolean;
}) {
  const location = useLocation();
  return (
    <NavLink
      className={({ isActive }) =>
        cn(
          'tb-focus relative flex items-center gap-2 rounded-md border border-transparent px-3 py-2 text-sm font-medium text-muted transition hover:bg-accent-soft hover:text-ink',
          (activeWhen ? activeWhen(location.pathname) : isActive) &&
            "border-accent-line bg-accent-soft text-accent before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
        )
      }
      to={to}
    >
      {icon}
      {label}
    </NavLink>
  );
}

export function AppShell() {
  const { logout, user } = useAuth();
  const { tenant } = useTenant();
  const isSuperAdmin = user?.role === 'super_admin';

  return (
    <div className="min-h-screen bg-background text-ink">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-surface px-4 py-5 lg:block">
        <div className="mb-8">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted">
            {isSuperAdmin ? 'Platform console' : tenant?.name}
          </div>
          <div className="mt-1 flex items-center gap-2 text-lg font-semibold">
            <span className="h-3 w-3 rounded-sm bg-accent" aria-hidden />
            {isSuperAdmin ? 'Tenant operations' : 'Hiring workspace'}
          </div>
        </div>
        <nav className="space-y-1">
          {isSuperAdmin ? (
            <ShellLink icon={<Building2 className="h-4 w-4" />} label="Tenants" to="/platform/tenants" />
          ) : null}
          {!isSuperAdmin ? (
            <>
              <ShellLink
                activeWhen={(pathname) => pathname === '/jobs' || (pathname.startsWith('/jobs/') && pathname !== '/jobs/create')}
                icon={<BriefcaseBusiness className="h-4 w-4" />}
                label="Jobs"
                to="/jobs"
              />
              <ShellLink icon={<PlusCircle className="h-4 w-4" />} label="Create job" to="/jobs/create" />
            </>
          ) : null}
          <ShellLink icon={<Settings className="h-4 w-4" />} label="Account" to="/settings/account" />
        </nav>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 lg:hidden">
              <div className="text-sm font-semibold">{isSuperAdmin ? 'Platform console' : tenant?.name}</div>
              <div className="text-xs text-muted">{isSuperAdmin ? 'Tenant operations' : 'Hiring workspace'}</div>
            </div>
            <nav className="flex gap-1 lg:hidden">
              {isSuperAdmin ? <ShellLink icon={<Building2 className="h-4 w-4" />} label="Tenants" to="/platform/tenants" /> : null}
              {!isSuperAdmin ? (
                <>
                  <ShellLink
                    activeWhen={(pathname) => pathname === '/jobs' || (pathname.startsWith('/jobs/') && pathname !== '/jobs/create')}
                    icon={<BriefcaseBusiness className="h-4 w-4" />}
                    label="Jobs"
                    to="/jobs"
                  />
                  <ShellLink icon={<PlusCircle className="h-4 w-4" />} label="Create" to="/jobs/create" />
                </>
              ) : null}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted">{user?.role}</p>
              </div>
              <Button icon={<LogOut className="h-4 w-4" />} variant="ghost" onClick={logout}>
                Sign out
              </Button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
