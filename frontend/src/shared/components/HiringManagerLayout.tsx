import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  User,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { ThemePreferenceControl } from '@/shared/components/ThemePreferenceControl';
import { NotificationPanel } from '@/shared/components/NotificationPanel';

const SIDEBAR_STORAGE_KEY = 'hiring-sidebar-collapsed';

type HiringManagerLayoutProps = {
  children: ReactNode;
};

function SidebarLink({
  to,
  icon: Icon,
  label,
  collapsed,
}: {
  to: string;
  icon: typeof Briefcase;
  label: string;
  collapsed: boolean;
}) {
  return (
    <NavLink
      to={to}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'flex items-center rounded-2xl py-3 text-sm transition-all duration-200',
          collapsed ? 'justify-center px-0 mx-2' : 'gap-3 px-3 mx-4',
          isActive
            ? 'bg-[var(--color-primary)] text-white font-semibold shadow-[var(--shadow-soft)]'
            : 'text-muted hover:bg-white/70 hover:text-foreground dark:hover:bg-white/10',
        )
      }
    >
      <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
      {!collapsed && <span>{label}</span>}
    </NavLink>
  );
}

function UtilitySidebarLinks({ collapsed }: { collapsed: boolean }) {
  const links = [
    { label: 'Account', icon: User, to: '/settings/account' },
    { label: 'Notifications', icon: Bell, to: '/settings/notifications' },
    { label: 'Preferences', icon: SlidersHorizontal, to: '/settings/preferences' },
  ] as const;

  return (
    <div className="px-3 pb-1">
      {!collapsed && (
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
          Settings
        </p>
      )}
      <div className="space-y-0.5">
        {links.map(({ label, icon: Icon, to }) => (
          <NavLink
            key={label}
            to={to}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'flex w-full items-center rounded-xl py-2 text-sm transition-colors',
                collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                isActive
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-semibold'
                  : 'text-muted hover:bg-white/70 hover:text-foreground dark:hover:bg-white/10',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="font-medium">{label}</span>}
          </NavLink>
        ))}
      </div>
    </div>
  );
}

export function HiringManagerLayout({ children }: HiringManagerLayoutProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside
        className={cn(
          'glass-panel-strong flex h-full shrink-0 flex-col overflow-hidden border-r border-border/70 transition-[width] duration-200 ease-out',
          collapsed ? 'w-[var(--sidebar-width-collapsed)]' : 'w-[var(--sidebar-width-expanded)]',
        )}
      >
        <Link
          to="/jobs"
          className={cn(
            'flex h-[64px] items-center border-b border-border/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            collapsed ? 'justify-center px-0' : 'px-6'
          )}
        >
          <img
            src="/logo.png"
            alt="NAVSAN"
            className={cn(
              'object-contain',
              collapsed
                ? 'h-7 w-7 rounded-md'
                : 'h-7 w-auto max-w-[min(100%,9rem)] object-left'
            )}
            width={collapsed ? 28 : 144}
            height={28}
            decoding="async"
          />
        </Link>
        <nav className="flex flex-1 flex-col gap-1.5 pt-6">
          {!collapsed && (
            <div className="px-6 mb-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
                Recruitment
              </p>
            </div>
          )}
          <SidebarLink
            to="/jobs"
            icon={Briefcase}
            label="Job Postings"
            collapsed={collapsed}
          />
        </nav>
        
        <div className="mt-auto border-t border-border/60 pt-3">
          <UtilitySidebarLinks collapsed={collapsed} />
        </div>
      </aside>
      
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="glass-panel flex h-[64px] shrink-0 items-center justify-between border-b border-border/70 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-xl p-2 text-muted transition-colors hover:bg-white/70 hover:text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] dark:hover:bg-white/10"
              aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
              aria-expanded={!collapsed}
            >
              {collapsed ? (
                <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
              ) : (
                <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
              )}
            </button>
            <div className="hidden md:block">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Dashboard</p>
              <p className="text-sm font-bold text-foreground">Hiring Workspace</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden lg:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                aria-label="Search"
                placeholder="Search jobs, candidates"
                className="h-9 w-[250px] rounded-lg border border-border/70 bg-white/75 py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted/80 outline-none transition focus:border-[var(--color-primary)]/40 dark:bg-white/10"
              />
            </div>
            <Link
              to="/jobs/create"
              className="hidden sm:flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-sm font-semibold text-white shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:bg-[var(--color-primary)]/90"
            >
              <Plus className="-ml-0.5 h-4 w-4" strokeWidth={2.5} />
              Create Job
            </Link>
            
            <div className="mx-1 hidden h-6 w-px bg-border/70 sm:block" />
            
            <ThemePreferenceControl buttonClassName="hover:bg-white/70 dark:hover:bg-white/10" />
            <button
              type="button"
              onClick={() => setNotificationsOpen((o) => !o)}
              aria-expanded={notificationsOpen}
              aria-controls={
                notificationsOpen ? 'notification-panel' : undefined
              }
              aria-haspopup="dialog"
              className={cn(
                'relative rounded-full p-2 text-muted transition-colors hover:bg-white/70 hover:text-foreground dark:hover:bg-white/10',
                'outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                notificationsOpen && 'bg-white/70 text-foreground dark:bg-white/10',
              )}
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
        </header>
        
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </div>
      </div>

      <NotificationPanel
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
      />
    </div>
  );
}
