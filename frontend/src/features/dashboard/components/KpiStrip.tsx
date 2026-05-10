import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, Clock, Inbox, Users, type LucideIcon } from 'lucide-react';
import type { DashboardMetrics } from '@/features/dashboard/hooks/useDashboardMetrics';
import { cn } from '@/shared/ui/cn';

type Tone = 'neutral' | 'good' | 'warn' | 'accent';

const ICON_TONE: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted',
  good: 'bg-good-50 text-good-700',
  warn: 'bg-warn-50 text-warn-700',
  accent: 'bg-accent-soft text-accent-700',
};

type KpiCardProps = {
  label: string;
  value: number | null;
  helper?: string;
  icon: LucideIcon;
  tone?: Tone;
  to?: string;
};

function KpiCard({ label, value, helper, icon: Icon, tone = 'neutral', to }: KpiCardProps) {
  const isInteractive = Boolean(to) && value !== null;
  const Wrapper: React.ElementType = isInteractive ? Link : 'div';
  const wrapperProps = isInteractive ? { to } : {};

  return (
    <Wrapper
      {...wrapperProps}
      className={cn(
        'group relative flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-card transition',
        isInteractive && 'tb-focus hover:-translate-y-0.5 hover:border-accent-line hover:shadow-card-lift',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-md',
            ICON_TONE[tone],
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        {isInteractive && (
          <ArrowUpRight
            className="h-3.5 w-3.5 text-muted-2 transition group-hover:text-ink"
            aria-hidden
          />
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-mono text-[28px] font-bold leading-none tracking-tight text-ink">
          {value === null ? '—' : value.toLocaleString('en-US')}
        </span>
        <span className="text-[12.5px] font-medium text-ink">{label}</span>
        {helper && <span className="text-[11.5px] text-muted">{helper}</span>}
      </div>
    </Wrapper>
  );
}

export function KpiStrip({ metrics }: { metrics: DashboardMetrics }) {
  const { openRolesCount, readyToReviewCount, agingCount, pipeline } = metrics;
  const queueHelper =
    readyToReviewCount === 0
      ? 'Nothing waiting'
      : `${readyToReviewCount === 1 ? '1 candidate' : `${readyToReviewCount} candidates`} need a decision`;
  const agingHelper =
    agingCount === 0 ? 'No candidates aging' : 'Open the queue to triage';
  const rolesHelper = openRolesCount === 1 ? '1 role open' : `${openRolesCount} roles open`;
  const totalCandidatesHelper =
    pipeline.applied === 0 ? 'No applications yet' : 'Across all open roles';

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        label="Open roles"
        value={openRolesCount}
        helper={rolesHelper}
        icon={Briefcase}
        tone="accent"
        to="/jobs"
      />
      <KpiCard
        label="In team queue"
        value={readyToReviewCount}
        helper={queueHelper}
        icon={Inbox}
        tone="good"
        to="/queue"
      />
      <KpiCard
        label="Aging > 5 days"
        value={agingCount}
        helper={agingHelper}
        icon={Clock}
        tone="warn"
        to="/queue"
      />
      <KpiCard
        label="Total applied"
        value={pipeline.applied}
        helper={totalCandidatesHelper}
        icon={Users}
        tone="neutral"
      />
    </div>
  );
}
