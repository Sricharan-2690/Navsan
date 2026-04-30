import { Link } from 'react-router-dom';
import {
  BellRing,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  Mail,
  MessageSquare,
  Smartphone,
  Users,
} from 'lucide-react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { SettingsSectionNav } from '@/modules/settings/components/SettingsSectionNav';

const NOTIFICATION_ROWS = [
  {
    key: 'new-applicants',
    label: 'New applicants',
    description: 'Alert when candidates apply to any open role.',
    email: true,
    inApp: true,
    sms: false,
  },
  {
    key: 'interviews',
    label: 'Interview updates',
    description: 'Schedule changes, confirmations, and cancellations.',
    email: true,
    inApp: true,
    sms: true,
  },
  {
    key: 'team-mentions',
    label: 'Team mentions',
    description: 'When your teammates mention you in notes.',
    email: false,
    inApp: true,
    sms: false,
  },
  {
    key: 'pipeline-moves',
    label: 'Pipeline stage changes',
    description: 'When candidates are moved between stages.',
    email: true,
    inApp: true,
    sms: false,
  },
] as const;

function channelCell(enabled: boolean) {
  return enabled ? (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-success-soft)] text-[var(--color-success)]">
      <Check className="h-3.5 w-3.5" />
    </span>
  ) : (
    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted-surface text-muted">
      —
    </span>
  );
}

export function SettingsNotificationsPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] pb-10">
      <div className="mb-3 text-xs text-muted">
        Home <span className="px-1">/</span> Settings <span className="px-1">/</span>{' '}
        <span className="font-semibold text-foreground">Notifications</span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-foreground">Notifications</h1>
      <p className="mt-1 text-sm text-muted">
        Control alerts for hiring activity, team updates, and delivery channels.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <SettingsSectionNav
          active="notifications"
          noteText="Balance urgent hiring alerts with daily digests to reduce noise."
        />

        <main className="space-y-4 lg:col-span-9">
          <Card className="rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">Delivery channels</h2>
              <Button className="rounded-full px-4 py-1.5 text-xs">Save preferences</Button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-border p-3">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Mail className="h-4 w-4 text-muted" />
                  Email
                </p>
                <p className="mt-1 text-xs text-muted">Primary for summaries and high-priority updates.</p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <BellRing className="h-4 w-4 text-muted" />
                  In-app
                </p>
                <p className="mt-1 text-xs text-muted">Real-time product alerts while using the dashboard.</p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Smartphone className="h-4 w-4 text-muted" />
                  SMS
                </p>
                <p className="mt-1 text-xs text-muted">Only for urgent actions and interview day reminders.</p>
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl p-5">
            <h2 className="text-base font-semibold text-foreground">Event subscriptions</h2>
            <div className="mt-4 overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[42rem] text-left">
                <thead className="border-b border-border bg-muted-surface/60">
                  <tr>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Event
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Email
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      In-app
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      SMS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {NOTIFICATION_ROWS.map((row) => (
                    <tr key={row.key} className="border-b border-border last:border-b-0">
                      <td className="px-3 py-2.5">
                        <p className="text-sm font-semibold text-foreground">{row.label}</p>
                        <p className="text-xs text-muted">{row.description}</p>
                      </td>
                      <td className="px-3 py-2.5">{channelCell(row.email)}</td>
                      <td className="px-3 py-2.5">{channelCell(row.inApp)}</td>
                      <td className="px-3 py-2.5">{channelCell(row.sms)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground">Digest schedule</h3>
              <ul className="mt-3 space-y-2 text-sm text-foreground">
                <li className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-muted" />
                  Daily summary at 7:30 PM
                </li>
                <li className="flex items-center gap-2">
                  <BriefcaseBusiness className="h-4 w-4 text-muted" />
                  Weekly hiring health report every Monday
                </li>
              </ul>
            </Card>

            <Card className="rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground">Escalation routing</h3>
              <ul className="mt-3 space-y-2 text-sm text-foreground">
                <li className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted" />
                  Escalate unreviewed candidates after 48 hours
                </li>
                <li className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted" />
                  Notify hiring manager + recruiter channel
                </li>
              </ul>
            </Card>
          </div>

          <div className="text-xs text-muted">
            Want to update account details instead?{' '}
            <Link to="/settings/account" className="font-semibold text-foreground">
              Go to Account
            </Link>
            .
          </div>
        </main>
      </div>
    </div>
  );
}
