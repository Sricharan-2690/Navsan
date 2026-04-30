import { Link } from 'react-router-dom';
import {
  Globe,
  Laptop,
  LayoutGrid,
  ListFilter,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { SettingsSectionNav } from '@/modules/settings/components/SettingsSectionNav';

const PREF_ROWS = [
  {
    title: 'Default candidate view',
    value: 'List view',
    icon: LayoutGrid,
    detail: 'Open candidate pipelines in compact list mode.',
  },
  {
    title: 'Sort order',
    value: 'SARA score (high to low)',
    icon: ListFilter,
    detail: 'Use score-first ordering in role and talent pool screens.',
  },
  {
    title: 'Auto-open AI insights',
    value: 'Enabled',
    icon: Sparkles,
    detail: 'Show recommendation panel when profile opens.',
  },
] as const;

export function SettingsPreferencesPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] pb-10">
      <div className="mb-3 text-xs text-muted">
        Home <span className="px-1">/</span> Settings <span className="px-1">/</span>{' '}
        <span className="font-semibold text-foreground">Preferences</span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-foreground">Preferences</h1>
      <p className="mt-1 text-sm text-muted">
        Customize your workspace defaults, display behavior, and regional settings.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <SettingsSectionNav
          active="preferences"
          noteText="Use shared team defaults for consistency, then personalize your own workspace."
        />

        <main className="space-y-4 lg:col-span-9">
          <Card className="rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-foreground">Workspace defaults</h2>
              <Button className="rounded-full px-4 py-1.5 text-xs">Save preferences</Button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {PREF_ROWS.map((pref) => {
                const Icon = pref.icon;
                return (
                  <div key={pref.title} className="rounded-xl border border-border p-3">
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Icon className="h-4 w-4 text-muted" />
                      {pref.title}
                    </p>
                    <p className="mt-1 text-sm font-medium text-foreground">{pref.value}</p>
                    <p className="mt-0.5 text-xs text-muted">{pref.detail}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground">Appearance</h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  className="rounded-xl border border-border bg-muted-surface/60 px-3 py-2 text-left"
                >
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Laptop className="h-4 w-4 text-muted" />
                    System
                  </p>
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-border px-3 py-2 text-left hover:bg-muted-surface"
                >
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Sun className="h-4 w-4 text-muted" />
                    Light
                  </p>
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-border px-3 py-2 text-left hover:bg-muted-surface"
                >
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Moon className="h-4 w-4 text-muted" />
                    Dark
                  </p>
                </button>
              </div>
            </Card>

            <Card className="rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground">Region &amp; language</h3>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-xl border border-border p-3">
                  <span className="inline-flex items-center gap-2 font-medium text-foreground">
                    <Globe className="h-4 w-4 text-muted" />
                    Language
                  </span>
                  <span className="text-muted">English (US)</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-border p-3">
                  <span className="inline-flex items-center gap-2 font-medium text-foreground">
                    <SlidersHorizontal className="h-4 w-4 text-muted" />
                    Date format
                  </span>
                  <span className="text-muted">MMM DD, YYYY</span>
                </div>
              </div>
            </Card>
          </div>

          <Card className="rounded-2xl p-5">
            <h2 className="text-base font-semibold text-foreground">Review workflow</h2>
            <div className="mt-3 grid gap-2">
              <div className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                <p className="font-medium text-foreground">Auto-expand candidate score breakdown</p>
                <span className="text-[var(--color-success)]">Enabled</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                <p className="font-medium text-foreground">Highlight top 3 ranked applicants</p>
                <span className="text-[var(--color-success)]">Enabled</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                <p className="font-medium text-foreground">Show only matched skills first</p>
                <span className="text-muted">Disabled</span>
              </div>
            </div>
          </Card>

          <div className="text-xs text-muted">
            Need to tune alert rules too?{' '}
            <Link to="/settings/notifications" className="font-semibold text-foreground">
              Open Notifications
            </Link>
            .
          </div>
        </main>
      </div>
    </div>
  );
}
