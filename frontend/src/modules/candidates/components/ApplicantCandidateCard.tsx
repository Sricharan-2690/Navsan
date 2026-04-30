import { Link } from 'react-router-dom';
import type { JobApplicant } from '@/modules/candidates/types';
import {
  buildApplicantMetrics,
  fitTierForScore,
} from '@/modules/candidates/utils/applicantAxisScores';
import { cn } from '@/shared/utils/cn';

type ApplicantCandidateCardProps = {
  applicant: JobApplicant;
  /** Profile route (job-scoped or global `/candidates/:id`). */
  to: string;
};

function tierScorePanelClass(tone: 'strong' | 'potential' | 'weak') {
  if (tone === 'strong') {
    return 'border-[var(--color-success)]/30 bg-[var(--color-success-soft)]/70';
  }
  if (tone === 'potential') {
    return 'border-[var(--color-warning)]/35 bg-[var(--color-warning-soft)]/60';
  }
  return 'border-[var(--color-danger)]/25 bg-[var(--color-danger-soft)]/50';
}

function tierScoreValueClass(tone: 'strong' | 'potential' | 'weak') {
  if (tone === 'strong') return 'text-[var(--color-success)]';
  if (tone === 'potential') return 'text-[var(--color-warning)]';
  return 'text-[var(--color-danger)]';
}

function tierBarFillClass(tone: 'strong' | 'potential' | 'weak') {
  if (tone === 'strong') return 'bg-[var(--color-success)]';
  if (tone === 'potential') return 'bg-[var(--color-warning)]';
  return 'bg-[var(--color-danger)]';
}

function formatPipelineStatus(s?: string): string | null {
  if (!s?.trim()) return null;
  return s
    .trim()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function ApplicantCandidateCard({
  applicant,
  to,
}: ApplicantCandidateCardProps) {
  const fullName = applicant.fullName?.trim() || 'Candidate';
  const roleTitle = applicant.roleTitle?.trim() || 'Candidate';
  const email = applicant.email?.trim() || '';
  const yearsExperience =
    typeof applicant.yearsExperience === 'number' &&
    Number.isFinite(applicant.yearsExperience) &&
    applicant.yearsExperience >= 0
      ? applicant.yearsExperience
      : 0;

  const { potentialFit, metrics } = buildApplicantMetrics(applicant);
  const fitTier = fitTierForScore(potentialFit);

  const pipelineLabel = formatPipelineStatus(applicant.pipelineStatus);
  const statusLabel =
    pipelineLabel ??
    (applicant.cardStatus === 'active_now' ? 'Active now' : 'Under review');
  const statusToneClass =
    applicant.cardStatus === 'active_now'
      ? 'bg-success-soft text-success'
      : 'bg-warning-soft text-warning';

  const appliedDate = (() => {
    if (!applicant.appliedAt) return 'N/A';
    const d = new Date(applicant.appliedAt);
    if (Number.isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  })();

  return (
    <Link
      to={to}
      className={cn(
        'group block h-full min-h-0 w-full min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm transition-all',
        'hover:-translate-y-0.5 hover:border-border/80 hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]',
      )}
    >
      <div className="flex h-full flex-col p-4 sm:p-5">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:gap-4">
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug text-foreground transition-colors group-hover:text-[var(--color-primary)] sm:line-clamp-1 sm:text-base">
              {fullName}
            </h3>
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted sm:line-clamp-1 sm:text-[0.8125rem]">
              <span className="text-foreground/90">{roleTitle}</span>
              <span className="mx-1.5 text-border" aria-hidden>
                ·
              </span>
              <span className="tabular-nums">{yearsExperience.toFixed(1)}</span>
              <span className="text-muted"> YOE</span>
            </p>
            <p className="mt-1 line-clamp-1 text-[0.6875rem] leading-normal text-muted sm:text-xs">
              {email}
            </p>
            <div className="mt-3 flex min-w-0 flex-row flex-wrap items-center justify-start gap-2">
              <span className="w-fit whitespace-nowrap rounded-full bg-muted-surface px-2.5 py-1 text-[0.625rem] font-medium text-muted sm:text-[0.6875rem]">
                Applied {appliedDate}
              </span>
            </div>
          </div>
          <div
            className={cn(
              'flex w-[4.25rem] shrink-0 flex-col items-center rounded-xl border px-2 py-2 text-center sm:w-[4.75rem] sm:px-2.5 sm:py-2.5',
              tierScorePanelClass(fitTier.tone),
            )}
          >
            <p
              className={cn(
                'text-2xl font-bold tabular-nums leading-none sm:text-[1.625rem]',
                tierScoreValueClass(fitTier.tone),
              )}
            >
              {potentialFit}
            </p>
            <p
              className={cn(
                'mt-1 w-full px-0.5 text-[0.5625rem] font-semibold uppercase leading-tight tracking-wide sm:text-[0.625rem]',
                fitTier.tone === 'strong' && 'text-[var(--color-success)]',
                fitTier.tone === 'potential' && 'text-[var(--color-warning)]',
                fitTier.tone === 'weak' && 'text-[var(--color-danger)]',
              )}
            >
              {fitTier.label}
            </p>
          </div>
        </div>

        <div className="mt-4 grid flex-1 grid-cols-2 gap-2.5 sm:gap-3">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="flex min-w-0 flex-col rounded-xl border border-border/80 bg-[var(--color-background)]/80 px-2.5 py-2 dark:bg-surface-elevated/40"
            >
              <div className="flex items-baseline justify-between gap-1.5">
                <p className="min-w-0 truncate text-[0.625rem] font-semibold leading-tight text-foreground sm:text-[0.6875rem]">
                  {metric.label}
                </p>
                <span className="shrink-0 tabular-nums text-[0.625rem] font-bold text-muted sm:text-[0.6875rem]">
                  {metric.score}
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--color-progress-track)]">
                <div
                  className={cn(
                    'h-full rounded-full transition-[width] duration-500',
                    tierBarFillClass(fitTier.tone),
                  )}
                  style={{ width: `${metric.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Link>
  );
}
