import { Link } from 'react-router-dom';
import type { DashboardMetrics } from '@/features/dashboard/hooks/useDashboardMetrics';
import type { QueueCandidate } from '@/features/queue/hooks/useQueueCandidates';
import { Avatar, type AvatarTone } from '@/shared/ui/Avatar';
import { Pill } from '@/shared/ui/Pill';
import { ScoreRing } from '@/shared/ui/ScoreRing';
import { cn } from '@/shared/ui/cn';

const DAY_MS = 86_400_000;
const AGING_THRESHOLD_MS = 5 * DAY_MS;

function daysSince(iso?: string): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const days = Math.floor((Date.now() - t) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return '1d ago';
  return `${days}d ago`;
}

function isAging(iso?: string): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t > AGING_THRESHOLD_MS;
}

function avatarToneFor(bucket: QueueCandidate['bucket']): AvatarTone {
  if (bucket === 'advance') return 'good';
  if (bucket === 'borderline') return 'warn';
  return 'neutral';
}

function UrgentRow({ candidate }: { candidate: QueueCandidate }) {
  const age = daysSince(candidate.appliedAt);
  const aging = isAging(candidate.appliedAt);
  const score = candidate.overallScore ?? candidate.stage1Score ?? null;

  return (
    <Link
      to={`/jobs/${candidate.jobId}/candidates/${candidate.applicationId}`}
      className={cn(
        'tb-focus group flex items-center gap-3.5 border-b border-border-soft px-5 py-3',
        'transition hover:bg-surface-2 last:border-b-0',
      )}
    >
      <Avatar name={candidate.name} size={32} tone={avatarToneFor(candidate.bucket)} />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[14px] font-medium text-ink">{candidate.name}</span>
          <Pill tone="neutral" className="flex-shrink-0">
            {candidate.jobTitle}
          </Pill>
        </div>
        <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted">
          <span className="truncate">{candidate.email}</span>
          {age ? (
            <>
              <span className="text-muted-2" aria-hidden="true">
                ·
              </span>
              <span
                className={cn('flex-shrink-0', aging ? 'font-medium text-warn-700' : 'text-muted')}
              >
                {age}
              </span>
            </>
          ) : null}
        </div>
      </div>

      <ScoreRing value={score} size={32} className="flex-shrink-0" />

      <span
        className="flex-shrink-0 text-[14px] text-muted-2 transition group-hover:text-muted"
        aria-hidden="true"
      >
        →
      </span>
    </Link>
  );
}

export function UrgentActionsCard({ metrics }: { metrics: DashboardMetrics }) {
  const { topUrgentCandidates, readyToReviewCount } = metrics;
  const hasCandidates = topUrgentCandidates.length > 0;

  return (
    <section className="overflow-hidden rounded-md border border-line bg-surface shadow-card">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold tracking-tight text-ink">Needs your action</h2>
          <p className="text-[12px] text-muted">
            {readyToReviewCount} {readyToReviewCount === 1 ? 'candidate' : 'candidates'} waiting
          </p>
        </div>
        <Link
          to="/queue"
          className="tb-focus flex-shrink-0 text-[12px] font-medium text-accent-hover hover:text-accent-700"
        >
          View all →
        </Link>
      </header>

      {hasCandidates ? (
        <>
          <div>
            {topUrgentCandidates.map((candidate) => (
              <UrgentRow key={candidate.applicationId} candidate={candidate} />
            ))}
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface-2 px-5 py-2.5 text-[12px] text-muted">
            <span>
              Showing top {topUrgentCandidates.length} of {readyToReviewCount} waiting
            </span>
          </footer>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <p className="text-[14px] font-medium text-ink">Nothing urgent today</p>
          <p className="mt-1 text-[12.5px] text-muted">
            New candidates land here as they finish Stage 1.
          </p>
        </div>
      )}
    </section>
  );
}
