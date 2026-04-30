import { Bell, CircleCheck, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/shared/ui/Card';
import { cn } from '@/shared/utils/cn';

type SettingsSectionNavProps = {
  active: 'account' | 'notifications' | 'preferences';
  noteTitle?: string;
  noteText?: string;
};

const SETTINGS_TABS = [
  { id: 'account', label: 'Account', icon: User, to: '/settings/account' },
  {
    id: 'notifications',
    label: 'Notifications',
    icon: Bell,
    to: '/settings/notifications',
  },
  {
    id: 'preferences',
    label: 'Preferences',
    icon: CircleCheck,
    to: '/settings/preferences',
  },
] as const;

export function SettingsSectionNav({
  active,
  noteTitle = 'Note',
  noteText = 'Configure alerts and workspace preferences for your team.',
}: SettingsSectionNavProps) {
  return (
    <aside className="space-y-3 lg:col-span-3">
      <Card className="rounded-2xl p-2">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              to={tab.to}
              className={cn(
                'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors',
                tab.id === active
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'text-muted hover:bg-muted-surface hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </Link>
          );
        })}
      </Card>
      <Card className="rounded-2xl border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-amber-800">
          {noteTitle}
        </p>
        <p className="mt-1 text-xs text-amber-900 dark:text-amber-100">{noteText}</p>
      </Card>
    </aside>
  );
}
