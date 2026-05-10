import { Link } from 'react-router-dom';
import { ChevronDown, Inbox } from 'lucide-react';
import type { DashboardMetrics } from '@/features/dashboard/hooks/useDashboardMetrics';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

function buildHeadline(readyCount: number, agingCount: number): string {
  if (readyCount === 0 && agingCount === 0) {
    return "You're all caught up. Nothing urgent right now.";
  }
  if (readyCount > 0 && agingCount > 0) {
    const readyNoun = plural(readyCount, 'candidate');
    const agingNoun = plural(agingCount, 'has', 'have');
    return `${readyCount} ${readyNoun} need you today, ${agingCount} ${agingNoun} been waiting more than 5 days.`;
  }
  if (readyCount > 0) {
    const noun = plural(readyCount, 'candidate');
    const verb = readyCount === 1 ? 'needs' : 'need';
    return `${readyCount} ${noun} ${verb} your attention today.`;
  }
  const agingNoun = plural(agingCount, 'candidate');
  const verb = agingCount === 1 ? 'has' : 'have';
  return `${agingCount} ${agingNoun} ${verb} been waiting more than 5 days.`;
}

function buildSubtitle(readyCount: number, agingCount: number, openRoles: number): string {
  if (readyCount === 0 && agingCount === 0) {
    return 'New candidates will land here as they finish Stage 1.';
  }
  const roleNoun = plural(openRoles, 'role');
  return `Across ${openRoles} open ${roleNoun}. Start with the most urgent below.`;
}

export function DashboardHero({ metrics }: { metrics: DashboardMetrics }) {
  const greeting = `${greetingFor(new Date().getHours())},`;
  const headline = buildHeadline(metrics.readyToReviewCount, metrics.agingCount);
  const subtitle = buildSubtitle(metrics.readyToReviewCount, metrics.agingCount, metrics.openRolesCount);
  const hasUrgent = metrics.readyToReviewCount > 0;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-[14px] text-muted">{greeting}</p>
        <h1 className="max-w-3xl text-[36px] font-semibold leading-[1.05] tracking-tight text-ink">
          {metrics.user.firstName}
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink/80">{headline}</p>
        <p className="text-[12.5px] text-muted">{subtitle}</p>
      </div>

      <div className="flex flex-shrink-0 items-center gap-2">
        <button
          type="button"
          disabled
          aria-label="Time period — coming soon"
          title="Time-scoped metrics coming soon"
          className="tb-focus inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12.5px] font-medium text-muted disabled:cursor-not-allowed"
        >
          This week
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </button>
        <Link
          to="/queue"
          className="tb-focus inline-flex h-9 items-center gap-1.5 rounded-md border border-accent bg-accent px-3 text-[12.5px] font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover"
        >
          <Inbox className="h-3.5 w-3.5" aria-hidden />
          {hasUrgent ? `Jump to queue (${metrics.readyToReviewCount})` : 'Open queue'}
        </Link>
      </div>
    </div>
  );
}
