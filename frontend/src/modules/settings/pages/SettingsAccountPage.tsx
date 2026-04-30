import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  KeyRound,
  Lock,
  Monitor,
  Shield,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';
import { SettingsSectionNav } from '@/modules/settings/components/SettingsSectionNav';

const TEAM_MEMBERS: any[] = [];

const ACTIVE_DEVICES: any[] = [];

function roleBadgeClass(tone: 'owner' | 'admin' | 'member') {
  if (tone === 'owner') return 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200';
  if (tone === 'admin') return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200';
  return 'bg-muted-surface text-muted';
}

function initials(name: string) {
  return name
    .split(' ')
    .map((x) => x[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function SettingsAccountPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] pb-10">
      <div className="mb-3 text-xs text-muted">
        Home <span className="px-1">/</span> Settings <span className="px-1">/</span>{' '}
        <span className="font-semibold text-foreground">Account</span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-foreground">Account</h1>
      <p className="mt-1 text-sm text-muted">
        Manage your profile, team access, security, and account lifecycle.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <SettingsSectionNav
          active="account"
          noteText="Configure account security to keep team access safe."
        />

        <main className="space-y-4 lg:col-span-9">
          <Card className="rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">User profile</h2>
              <Button className="rounded-full px-4 py-1.5 text-xs">Save changes</Button>
            </div>
            <div className="mt-4 rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-white">
                  U
                </div>
                <div>
                  <p className="font-semibold text-foreground">User</p>
                  <p className="text-xs text-muted">Hiring Manager · Navsan</p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted">Full name</p>
                  <p className="font-medium text-foreground">—</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Job title</p>
                  <p className="font-medium text-foreground">—</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Work email</p>
                  <p className="font-medium text-foreground">—</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Phone number</p>
                  <p className="font-medium text-foreground">—</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Organization</p>
                  <p className="font-medium text-foreground">Navsan</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Time zone</p>
                  <p className="font-medium text-foreground">UTC</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">Team &amp; permissions</h2>
              <Button variant="outline" className="gap-2 rounded-full px-4 py-1.5 text-xs">
                <UserPlus className="h-3.5 w-3.5" />
                Invite member
              </Button>
            </div>
            <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
              {TEAM_MEMBERS.map((member) => (
                <li key={member.email} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--color-primary-soft)] text-xs font-bold text-[var(--color-primary)]">
                      {initials(member.name)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{member.name}</p>
                      <p className="text-xs text-muted">
                        {member.role} · {member.email}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                        roleBadgeClass(member.tone),
                      )}
                    >
                      {member.badge}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-muted transition-colors hover:text-foreground"
                  >
                    Manage
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="rounded-2xl p-5">
            <h2 className="text-base font-semibold text-foreground">Security</h2>
            <div className="mt-4 grid gap-2">
              <div className="flex items-center justify-between rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-muted" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Password</p>
                    <p className="text-xs text-muted">Last changed 26 days ago</p>
                  </div>
                </div>
                <button type="button" className="text-xs font-semibold text-muted hover:text-foreground">Change</button>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-muted" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Two-factor authentication</p>
                    <p className="text-xs text-[var(--color-success)]">Enabled · Authenticator app</p>
                  </div>
                </div>
                <button type="button" className="text-xs font-semibold text-muted hover:text-foreground">Manage</button>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-muted" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Recovery codes</p>
                    <p className="text-xs text-muted">8 remaining</p>
                  </div>
                </div>
                <button type="button" className="text-xs font-semibold text-muted hover:text-foreground">Regenerate</button>
              </div>
            </div>

            <h3 className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              Active sessions
            </h3>
            <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
              {ACTIVE_DEVICES.map((device) => (
                <li key={device.name} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex items-center gap-2">
                    {device.name.includes('iPhone') ? (
                      <Smartphone className="h-4 w-4 text-muted" />
                    ) : (
                      <Monitor className="h-4 w-4 text-muted" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-foreground">{device.name}</p>
                      <p className="text-xs text-muted">{device.meta}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-muted">{device.state}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="rounded-2xl p-5">
            <h2 className="text-base font-semibold text-foreground">Plan &amp; data</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-border p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Current plan</p>
                <p className="mt-1 text-lg font-bold text-foreground">Talent · Growth</p>
                <p className="text-xs text-muted">Renews in Jul 2026</p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Seats</p>
                <p className="mt-1 text-lg font-bold text-foreground">4 / 10</p>
                <p className="text-xs text-muted">6 seats available</p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Data retention</p>
                <p className="mt-1 text-lg font-bold text-foreground">36 months</p>
                <p className="text-xs text-muted">For GDPR/EEOC compliance</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-danger/30 bg-danger-soft/40 p-3">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-danger">
                <AlertTriangle className="h-4 w-4" />
                Danger zone
              </p>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                <button
                  type="button"
                  className="rounded-xl border border-danger/40 bg-background px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-danger-soft/40"
                >
                  <p className="font-semibold">Transfer ownership</p>
                  <p className="text-xs text-muted">Move workspace owner to another admin</p>
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-danger/40 bg-background px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger-soft/40"
                >
                  <p className="font-semibold">Delete account</p>
                  <p className="text-xs text-danger/80">Permanent action · includes all history</p>
                </button>
              </div>
            </div>
          </Card>

          <div className="text-xs text-muted">
            Need help configuring advanced settings? <Link to="/jobs" className="font-semibold text-foreground">Return to dashboard</Link>.
          </div>
        </main>
      </div>
    </div>
  );
}
