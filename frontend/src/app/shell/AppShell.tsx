import { useMemo, useState } from 'react';
import { Building2, Inbox, LayoutDashboard, LogOut, Plus, Settings, Star } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useTenant } from '@/features/tenant/TenantContext';
import { useJobs } from '@/features/jobs/hooks/useJobs';
import { useRolePins } from '@/features/jobs/hooks/useRolePins';
import { useQueueCandidates } from '@/features/queue/hooks/useQueueCandidates';
import { CommandPalette, type PaletteItem } from '@/shared/command-palette/CommandPalette';
import { useKeyboardShortcuts } from '@/shared/keyboard/useKeyboardShortcuts';
import { Avatar } from '@/shared/ui/Avatar';
import { KbdHint } from '@/shared/ui/KbdHint';
import { cn } from '@/shared/ui/cn';
import type { Job } from '@/shared/types/domain';

function PinnedRoleLink({ job, readyCount }: { job: Job; readyCount: number }) {
  return (
    <NavLink
      to={`/jobs/${job.id}`}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-muted transition hover:bg-surface-2 hover:text-ink',
          isActive &&
            "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
        )
      }
    >
      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-good" aria-hidden />
      <span className="flex-1 truncate">{job.title}</span>
      {readyCount > 0 && (
        <span className="flex-shrink-0 font-mono text-[11px] font-medium text-good-700">{readyCount}</span>
      )}
    </NavLink>
  );
}

export function AppShell() {
  const { logout, user } = useAuth();
  const { tenant } = useTenant();
  const navigate = useNavigate();
  const { pinned } = useRolePins();
  const isSuperAdmin = user?.role === 'super_admin';
  const { data: jobs } = useJobs();
  const queue = useQueueCandidates();
  const pinnedJobs = useMemo(
    () => (jobs ?? []).filter((j) => pinned.includes(j.id)),
    [jobs, pinned],
  );
  const readyByJob = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of queue.advance) map.set(c.jobId, (map.get(c.jobId) ?? 0) + 1);
    return map;
  }, [queue.advance]);
  const queueCount = queue.advance.length + queue.borderline.length;
  const [paletteOpen, setPaletteOpen] = useState(false);

  const tenantInitial = (tenant?.name?.[0] ?? 'T').toUpperCase();
  const totalRoles = jobs?.length ?? 0;

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      { id: 'nav-queue', kind: 'go', label: "Today's queue", sub: 'Cross-role triage', onSelect: () => navigate('/queue') },
      { id: 'nav-roles', kind: 'go', label: 'All roles', sub: totalRoles === 1 ? '1 role' : `${totalRoles} roles`, onSelect: () => navigate('/jobs') },
      { id: 'nav-create', kind: 'action', label: 'Create new role', sub: 'Draft from one line', onSelect: () => navigate('/jobs/create') },
    ];
    if (jobs) {
      for (const job of jobs) {
        items.push({
          id: `role-${job.id}`,
          kind: 'role',
          label: job.title,
          sub: [job.department, job.location].filter(Boolean).join(' · '),
          onSelect: () => navigate(`/jobs/${job.id}`),
        });
      }
    }
    return items;
  }, [jobs, navigate, totalRoles]);

  useKeyboardShortcuts(
    {
      'Meta+k': (e) => {
        e.preventDefault();
        setPaletteOpen(true);
      },
      'Ctrl+k': (e) => {
        e.preventDefault();
        setPaletteOpen(true);
      },
    },
    [],
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-ink">
      <aside className="flex w-60 flex-shrink-0 flex-col border-r border-line bg-surface">
        <div className="flex items-center gap-2.5 px-4 py-4">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-md text-[13px] font-semibold tracking-tight text-accent-ink"
            style={{ background: 'linear-gradient(135deg, var(--tb-accent), var(--tb-accent-hover))' }}
          >
            {tenantInitial}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold tracking-tight">{tenant?.name ?? 'Workspace'}</div>
            <div className="text-[11px] text-muted">Hiring workspace</div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {isSuperAdmin ? (
            <nav className="space-y-0.5 px-2 pt-1" aria-label="Primary">
              <NavLink
                to="/platform/tenants"
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink',
                    isActive &&
                      "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
                  )
                }
              >
                <Building2 className="h-4 w-4" />
                Tenants
              </NavLink>
            </nav>
          ) : (
            <>
              <div className="px-2 pt-3 pb-2">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-[12px] text-muted-2 transition hover:text-ink"
                >
                  <span>Search</span>
                  <KbdHint>⌘K</KbdHint>
                </button>
              </div>
              <nav className="space-y-0.5 px-2" aria-label="Primary">
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink',
                      isActive &&
                        "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
                    )
                  }
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </NavLink>
                <NavLink
                  to="/queue"
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink',
                      isActive &&
                        "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
                    )
                  }
                >
                  <span className="flex items-center gap-2">
                    <Inbox className="h-4 w-4" />
                    Today's queue
                  </span>
                  {queueCount > 0 && (
                    <span className="font-mono text-[11px] font-medium text-good-700">{queueCount}</span>
                  )}
                </NavLink>
                <NavLink
                  to="/jobs/create"
                  className={({ isActive }) =>
                    cn(
                      'relative flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink',
                      isActive &&
                        "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
                    )
                  }
                >
                  <Plus className="h-4 w-4" />
                  New role
                </NavLink>
              </nav>
  
              {pinnedJobs.length > 0 && (
                <div className="mt-5 px-2">
                  <div className="mb-1 flex items-center gap-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-2">
                    <Star className="h-3 w-3" />
                    Pinned
                  </div>
                  <div className="space-y-0.5">
                    {pinnedJobs.map((job) => (
                      <PinnedRoleLink key={job.id} job={job} readyCount={readyByJob.get(job.id) ?? 0} />
                    ))}
                  </div>
                </div>
              )}
  
              <NavLink
                to="/jobs"
                end
                className={({ isActive }) =>
                  cn(
                    'relative mx-2 mt-4 flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink',
                    isActive &&
                      "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
                  )
                }
              >
                <span>All roles</span>
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-muted-2">{totalRoles}</span>
                  <span className="text-[12px] text-muted-2">→</span>
                </span>
              </NavLink>
            </>
          )}
        </div>

        <NavLink
          to="/settings/account"
          className={({ isActive }) =>
            cn(
              'relative mx-2 mb-1 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink',
              isActive &&
                "bg-accent-soft text-accent-700 before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-accent before:content-['']",
            )
          }
        >
          <Settings className="h-4 w-4" />
          Settings
        </NavLink>

        <div className="mx-2 mb-2 flex items-center gap-2 rounded-md border-t border-line px-2 pt-3">
          <Avatar name={user?.name ?? user?.email ?? '?'} size={32} tone="accent" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink">{user?.name ?? 'User'}</div>
            <div className="text-[10px] text-muted">{user?.role ?? ''}</div>
          </div>
          <button
            onClick={logout}
            className="tb-focus rounded p-1 text-muted transition hover:bg-surface-2 hover:text-ink"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <Outlet />
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} />
    </div>
  );
}
