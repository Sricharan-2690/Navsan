import { useMemo, useState, type ReactNode } from 'react';
import { Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { JobApplicant } from '@/modules/candidates/types';
import { ApplicantCandidateCard } from '@/modules/candidates/components/ApplicantCandidateCard';
import { Input } from '@/shared/ui/Input';
import { cn } from '@/shared/utils/cn';

const FILTERS = [
  'All Talent',
  'Highly Recommended',
  'Pending Review',
  'Interviewing',
  'Offers',
] as const;

export type PipelineCandidatesViewProps = {
  title: string;
  subtitle?: ReactNode;
  /** e.g. job page actions (New Job, Sara AI) — optional */
  actions?: ReactNode;
  isLoading: boolean;
  applicants: JobApplicant[];
  resolveProfilePath: (applicant: JobApplicant) => string;
};

function applicantMatchesSearch(a: JobApplicant, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return (
    a.fullName.toLowerCase().includes(s) ||
    a.roleTitle.toLowerCase().includes(s) ||
    a.email?.toLowerCase().includes(s) ||
    a.skills.some((sk) => sk.toLowerCase().includes(s))
  );
}

function applicantMatchesFilter(
  a: JobApplicant,
  filter: (typeof FILTERS)[number],
): boolean {
  switch (filter) {
    case 'Highly Recommended':
      return a.overallMatch >= 80;
    case 'Pending Review':
      return a.cardStatus === 'under_review';
    case 'Interviewing':
      return a.overallMatch >= 50 && a.overallMatch < 80 && a.cardStatus !== 'under_review';
    case 'Offers':
      return a.overallMatch >= 90;
    case 'All Talent':
    default:
      return true;
  }
}

export function PipelineCandidatesView({
  title,
  subtitle,
  actions,
  isLoading,
  applicants,
  resolveProfilePath,
}: PipelineCandidatesViewProps) {
  const [activeFilter, setActiveFilter] =
    useState<(typeof FILTERS)[number]>('All Talent');
  const [searchQuery, setSearchQuery] = useState('');

  const defaultSubtitle = useMemo(
    () => (
      <span className="mt-3 flex max-w-2xl items-start gap-2.5 text-sm leading-relaxed text-[var(--color-muted)]">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
        Analyze and track candidates across your pipeline.
      </span>
    ),
    [],
  );

  const filteredApplicants = useMemo(() => {
    return applicants
      .filter((a) => applicantMatchesFilter(a, activeFilter))
      .filter((a) => applicantMatchesSearch(a, searchQuery));
  }, [applicants, activeFilter, searchQuery]);

  return (
    <div className="mx-auto max-w-7xl pb-10 sm:pb-12 lg:pb-14">
      <div className="flex flex-col gap-6 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0 flex-1 space-y-0">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem] sm:leading-tight">
            {title}
          </h1>
          <div className="pt-1">{subtitle ?? defaultSubtitle}</div>
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:justify-end sm:gap-3">
            {actions}
          </div>
        ) : null}
      </div>

      <div className="mt-10 flex flex-col gap-5 sm:mt-12 lg:flex-row lg:items-stretch lg:gap-6">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted sm:left-4" />
          <Input
            placeholder="Search candidates, roles, or pipeline..."
            className="h-11 pl-10 pr-24 text-[15px] sm:h-12 sm:pl-11 sm:pr-28 sm:text-base"
            aria-label="Search candidates"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-border bg-muted-surface px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted sm:right-4">
            ⌘ K
          </span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2.5 sm:mt-8 sm:gap-3">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setActiveFilter(f)}
            className={cn(
              'rounded-full px-4 py-2.5 text-sm font-medium transition-colors sm:px-5 sm:py-2.5',
              activeFilter === f
                ? 'bg-primary text-primary-foreground shadow-sm ring-1 ring-primary/15'
                : 'border border-border bg-surface text-foreground hover:border-border hover:bg-background',
            )}
          >
            {f}
          </button>
        ))}
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-background sm:px-5"
          aria-disabled
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0 opacity-70" />
          More filters
        </button>
      </div>

      {isLoading ? (
        <p className="mt-14 text-base font-medium text-[var(--color-muted)] sm:mt-16">
          Loading…
        </p>
      ) : filteredApplicants.length === 0 ? (
        <div className="mt-14 rounded-2xl border border-dashed border-border bg-surface/50 px-6 py-12 text-center sm:mt-16 sm:px-10 sm:py-14">
          <p className="mx-auto max-w-md text-base leading-relaxed text-[var(--color-muted)]">
            {applicants.length === 0
              ? 'No candidates yet.'
              : 'No candidates match your search or filters.'}
          </p>
        </div>
      ) : (
        <ul className="mt-12 grid grid-cols-1 gap-5 sm:mt-14 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
          {filteredApplicants.map((a) => (
            <li key={a.id} className="flex min-w-0">
              <ApplicantCandidateCard
                applicant={a}
                to={resolveProfilePath(a)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
