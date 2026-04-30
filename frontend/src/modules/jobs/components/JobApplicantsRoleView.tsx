import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BriefcaseBusiness,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  Grid2X2,
  List,
  ListChecks,
  MapPin,
  Search,
  Eye,
  Star,
  Users,
  X,
  ArrowDownAz,
  Mail,
} from 'lucide-react';
import { FilterSelect, type FilterSelectOption } from '@/shared/ui/FilterSelect';
import type { JobApplicant } from '@/modules/candidates/types';
import type { Job } from '@/modules/jobs/types';
import {
  buildApplicantMetrics,
  buildJobRowSkillBars,
  fitTierForScore,
} from '@/modules/candidates/utils/applicantAxisScores';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { cn } from '@/shared/utils/cn';

const FILTERS = [
  'All Talent',
  'Highly Recommended',
  'Pending Review',
  'Interviewing',
  'Offers',
] as const;

const PAGE_SIZE = 5;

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

const SORT_OPTIONS: FilterSelectOption[] = [
  { value: 'sara', label: 'SARA score' },
  { value: 'name', label: 'Name (A–Z)' },
];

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
      return (
        a.overallMatch >= 50 &&
        a.overallMatch < 80 &&
        a.cardStatus !== 'under_review'
      );
    case 'Offers':
      return a.overallMatch >= 90;
    case 'All Talent':
    default:
      return true;
  }
}

function jobStatusLabel(status: Job['status']): string {
  if (status === 'open') return 'Active';
  if (status === 'draft') return 'Draft';
  return 'Closed';
}

function jobStatusBadgeClass(status: Job['status']): string {
  if (status === 'open') return 'bg-success-soft text-success';
  if (status === 'draft') return 'bg-muted-surface text-muted';
  return 'bg-border text-muted';
}

function formatPostedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** AI match summary for the role table (aligned with score tiers at 80 / 55). */
function recommendationStatusFromScore(score: number): {
  label: string;
  tone: 'strong' | 'potential' | 'weak';
} {
  if (score >= 80) return { label: 'Strong Fit', tone: 'strong' };
  if (score >= 55) return { label: 'Good Fit', tone: 'potential' };
  return { label: 'Needs Review', tone: 'weak' };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function statusBadgeClass(tone: 'strong' | 'potential' | 'weak'): string {
  if (tone === 'strong')
    return 'bg-success-soft text-success ring-1 ring-success/20';
  if (tone === 'potential')
    return 'bg-[var(--color-warning)]/15 text-[var(--color-warning)] ring-1 ring-[var(--color-warning)]/25';
  return 'bg-danger-soft text-danger ring-1 ring-danger/20';
}

function aggregatePipelineStats(applicants: JobApplicant[]) {
  const total = applicants.length;
  const aiShortlisted = applicants.filter((a) => a.overallMatch >= 73).length;
  const interview = applicants.filter(
    (a) =>
      (a.stage ?? 0) >= 3 ||
      /interview|onsite|loop/i.test(a.pipelineStatus ?? '') ||
      (a.overallMatch >= 55 &&
        a.overallMatch < 82 &&
        a.cardStatus !== 'under_review'),
  ).length;
  const offers = applicants.filter((a) =>
    /offer extended|offer sent/i.test(a.pipelineStatus ?? ''),
  ).length;
  const hired = applicants.filter((a) =>
    /hired|placed|accepted/i.test(a.pipelineStatus ?? ''),
  ).length;
  return { total, aiShortlisted, interview, hired, offers };
}

function barColorClass(tone: 'strong' | 'potential' | 'weak'): string {
  if (tone === 'strong') return 'bg-[var(--color-success)]';
  if (tone === 'potential') return 'bg-[var(--color-warning)]';
  return 'bg-[var(--color-danger)]';
}

function ringColorClass(tone: 'strong' | 'potential' | 'weak'): string {
  if (tone === 'strong') return 'text-[var(--color-success)]';
  if (tone === 'potential') return 'text-[var(--color-warning)]';
  return 'text-[var(--color-danger)]';
}

function scorePillClass(score: number): string {
  if (score >= 90) return 'bg-success-soft text-success';
  if (score > 50) return 'bg-warning-soft text-warning';
  return 'bg-danger-soft text-danger';
}

function stageLabel(applicant: JobApplicant): string {
  const status = (applicant.pipelineStatus ?? '').toLowerCase();
  if (status.includes('shortlist') || applicant.overallMatch >= 85) return 'Shortlisted';
  if (status.includes('interview')) return 'Interviewing';
  if (status.includes('offer')) return 'Offers';
  return 'Applied';
}

function stageDotClass(stage: string): string {
  if (stage === 'Shortlisted') return 'bg-success';
  if (stage === 'Interviewing') return 'bg-warning';
  if (stage === 'Offers') return 'bg-[var(--color-primary)]';
  return 'bg-warning';
}

function applicantLocationLabel(a: JobApplicant): string {
  if (a.location && a.location !== '—') return a.location;
  const status = (a.pipelineStatus ?? '').toLowerCase();
  if (status.includes('remote')) return 'Remote';
  return '—';
}

function rowAccentClass(rank: number): string {
  if (rank <= 3) return 'before:bg-[var(--color-primary)]';
  return 'before:bg-transparent';
}

function rankBadgeClass(rank: number): string {
  if (rank <= 3) return 'bg-orange-500 text-white';
  return 'bg-muted-surface text-muted';
}

function ScoreRing({
  value,
  tone,
  size = 'md',
}: {
  value: number;
  tone: 'strong' | 'potential' | 'weak';
  size?: 'md' | 'sm';
}) {
  const r = size === 'sm' ? 26 : 34;
  const vb = size === 'sm' ? 68 : 88;
  const center = vb / 2;
  const stroke = size === 'sm' ? 7 : 9;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const dash = (clamped / 100) * c;
  const gap = Math.max(0.001, c - dash);
  const box = size === 'sm' ? 'h-14 w-14' : 'h-[4.5rem] w-[4.5rem]';
  const valueText = size === 'sm' ? 'text-sm' : 'text-lg';

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={cn(
          'relative grid shrink-0 place-items-center',
          box,
        )}
      >
        <svg
          className="col-start-1 row-start-1 h-full w-full -rotate-90"
          viewBox={`0 0 ${vb} ${vb}`}
          aria-hidden
        >
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            className="stroke-[var(--color-border)]"
            strokeWidth={stroke}
          />
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            className={cn('stroke-current', ringColorClass(tone))}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${gap}`}
          />
        </svg>
        <span
          className={cn(
            'col-start-1 row-start-1 font-bold tabular-nums text-foreground',
            valueText,
          )}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function PaginationBar({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  const window: (number | 'ellipsis')[] = (() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = new Set<number>();
    pages.add(1);
    pages.add(totalPages);
    for (let p = page - 1; p <= page + 1; p++) {
      if (p >= 1 && p <= totalPages) pages.add(p);
    }
    const sorted = [...pages].sort((a, b) => a - b);
    const out: (number | 'ellipsis')[] = [];
    for (let i = 0; i < sorted.length; i++) {
      const n = sorted[i];
      const prev = sorted[i - 1];
      if (i > 0 && prev !== undefined && n - prev > 1) out.push('ellipsis');
      out.push(n);
    }
    return out;
  })();

  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-center gap-1 border-t border-border pt-6"
      aria-label="Candidate pages"
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className="rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted-surface disabled:pointer-events-none disabled:opacity-40"
      >
        Previous
      </button>
      {window.map((item, idx) =>
        item === 'ellipsis' ? (
          <span
            key={`e-${idx}`}
            className="px-2 text-sm text-muted"
            aria-hidden
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPage(item)}
            className={cn(
              'min-w-[2.25rem] rounded-[var(--radius-md)] px-3 py-2 text-sm font-semibold tabular-nums transition-colors',
              item === page
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                : 'text-foreground hover:bg-muted-surface',
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        className="rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted-surface disabled:pointer-events-none disabled:opacity-40"
      >
        Next
      </button>
    </nav>
  );
}

export type JobApplicantsRoleViewProps = {
  job: Job;
  isLoading: boolean;
  applicants: JobApplicant[];
  resolveProfilePath: (applicant: JobApplicant) => string;
  actions?: ReactNode;
};

export function JobApplicantsRoleView({
  job,
  isLoading,
  applicants,
  resolveProfilePath,
  actions,
}: JobApplicantsRoleViewProps) {
  const [activeFilter, setActiveFilter] =
    useState<(typeof FILTERS)[number]>('All Talent');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'sara' | 'name'>('sara');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [page, setPage] = useState(1);

  const validApplicants = useMemo(
    () => applicants.filter((a) => Boolean(a.fullName?.trim())),
    [applicants],
  );

  const filteredApplicants = useMemo(() => {
    return validApplicants
      .filter((a) => applicantMatchesFilter(a, activeFilter))
      .filter((a) => applicantMatchesSearch(a, searchQuery));
  }, [validApplicants, activeFilter, searchQuery]);

  const sortedApplicants = useMemo(() => {
    const copy = [...filteredApplicants];
    if (sortBy === 'name') {
      copy.sort((a, b) =>
        a.fullName.localeCompare(b.fullName, undefined, {
          sensitivity: 'base',
        }),
      );
    } else {
      copy.sort((a, b) => b.overallMatch - a.overallMatch);
    }
    return copy;
  }, [filteredApplicants, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedApplicants.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [activeFilter, searchQuery, sortBy, applicants.length]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageSlice = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return sortedApplicants.slice(start, start + PAGE_SIZE);
  }, [sortedApplicants, page]);

  const stats = useMemo(
    () => aggregatePipelineStats(validApplicants),
    [validApplicants],
  );

  const statCards: {
    label: string;
    value: number;
    icon: typeof Users;
  }[] = [
    { label: 'Total Applicants', value: stats.total, icon: Users },
    { label: 'Shortlisted', value: stats.aiShortlisted, icon: ListChecks },
    { label: 'Interview round', value: stats.interview, icon: CalendarClock },
    { label: 'Offers', value: stats.offers, icon: Mail },
    { label: 'Hired', value: stats.hired, icon: Award },
  ];

  const workLabel =
    [job.workType, job.employmentType].filter(Boolean).join(' · ') ||
    'Role';

  return (
    <div className="mx-auto w-full max-w-[1320px] pb-10">
      <Link
        to="/jobs"
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-md"
      >
        <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
        All jobs
      </Link>

      <section className="glass-panel-strong rounded-2xl border border-border/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em]',
                  jobStatusBadgeClass(job.status),
                )}
              >
                {jobStatusLabel(job.status)}
              </span>
              <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-primary)]">
                {job.department || 'General'}
              </span>
            </div>
            <h1 className="text-[1.75rem] font-bold tracking-tight text-foreground">
              {job.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 opacity-80" />
                {job.location || 'Location TBD'}
              </span>
              <span>{workLabel}</span>
              <span>Posted {formatPostedDate(job.createdAt)}</span>
              <span className="text-xs font-semibold text-foreground">
                {job.salaryRange?.min || job.salaryRange?.max
                  ? `${new Intl.NumberFormat('en-IN', { style: 'currency', currency: job.salaryRange?.currency || 'INR', maximumFractionDigits: 0 }).format(job.salaryRange?.min ?? 0)} - ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: job.salaryRange?.currency || 'INR', maximumFractionDigits: 0 }).format(job.salaryRange?.max ?? 0)}`
                  : 'Salary not disclosed'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {actions}
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            const pct = stats.total > 0 ? Math.round((card.value / stats.total) * 100) : 0;
            return (
              <div
                key={card.label}
                className="rounded-xl border border-border/70 bg-white/75 p-3 dark:bg-white/5"
              >
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted">
                  <span>{card.label}</span>
                  <span>{pct}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-3xl font-bold tabular-nums text-foreground">{card.value}</p>
                  <span className="rounded-full bg-[var(--color-primary-soft)] p-1.5 text-[var(--color-primary)]">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--color-progress-track)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-primary)]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="inline-flex items-center gap-2 text-xl font-semibold text-foreground">
              Candidate pipeline
              <span className="rounded-full bg-muted-surface px-2 py-0.5 text-sm font-semibold text-muted">
                {sortedApplicants.length}
              </span>
            </h2>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
              <ListChecks className="h-3.5 w-3.5" />
              Ranked by SARA match
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted hover:text-foreground',
                viewMode === 'list'
                  ? 'bg-[#0b1220] text-white border-[#0b1220]'
                  : 'bg-white dark:bg-white/5',
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted hover:text-foreground',
                viewMode === 'grid'
                  ? 'bg-[#0b1220] text-white border-[#0b1220]'
                  : 'bg-white dark:bg-white/5',
              )}
            >
              <Grid2X2 className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">Sort:</span>
              <FilterSelect
                aria-label="Sort candidates"
                value={sortBy}
                onChange={(v) => setSortBy(v === 'name' ? 'name' : 'sara')}
                options={SORT_OPTIONS}
                placeholder="Sort by"
                icon={<ArrowDownAz className="h-4 w-4" />}
                className="w-[160px]"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Search by name, role, or skill..."
              className="h-10 rounded-xl border-border/80 bg-background pl-10 text-sm"
              aria-label="Search candidates"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setActiveFilter(f)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                  activeFilter === f
                    ? 'bg-[#0f172a] text-white shadow-sm'
                    : 'border border-border bg-background text-foreground hover:bg-muted-surface',
                )}
              >
                {f}
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] leading-none',
                    activeFilter === f
                      ? 'bg-white/20 text-white'
                      : 'bg-muted-surface text-muted',
                  )}
                >
                  {validApplicants.filter((a) => applicantMatchesFilter(a, f)).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <p className="mt-10 text-sm text-muted">Loading…</p>
        ) : sortedApplicants.length === 0 ? (
          <p className="mt-10 text-sm text-muted">
            {validApplicants.length === 0
              ? 'No candidates yet for this role.'
              : 'No candidates match your search or filters.'}
          </p>
        ) : (
          <>
            {viewMode === 'grid' ? (
              <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {pageSlice.map((a, i) => {
                  const rank = (page - 1) * PAGE_SIZE + i + 1;
                  const { potentialFit } = buildApplicantMetrics(a);
                  const tier = fitTierForScore(potentialFit);
                  const rec = recommendationStatusFromScore(potentialFit);
                  const bars = buildJobRowSkillBars(a);
                  const yoe =
                    typeof a.yearsExperience === 'number' &&
                    Number.isFinite(a.yearsExperience) &&
                    a.yearsExperience >= 0
                      ? a.yearsExperience.toFixed(0)
                      : '—';
                  const appliedDate = a.appliedAt ? formatPostedDate(a.appliedAt) : 'N/A';
                  const stage = stageLabel(a);
                  return (
                    <li key={a.id}>
                      <article className="relative rounded-2xl border border-border bg-white/85 p-4 shadow-sm dark:bg-white/5">
                        <div className={cn('absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r', rank <= 3 ? 'from-orange-400 to-amber-400' : 'from-border to-border')} />
                        <div className="flex items-start justify-between gap-3 pt-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={cn('inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shadow-sm', rankBadgeClass(rank))}>
                                {rank}
                              </span>
                              <div className="min-w-0">
                                <Link
                                  to={resolveProfilePath(a)}
                                  className="group block min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-1"
                                >
                                  <p className="truncate text-[1.05rem] font-bold text-foreground transition-colors group-hover:text-[var(--color-primary)]">
                                    {a.fullName}
                                  </p>
                                  <p className="truncate text-xs text-muted transition-colors group-hover:text-foreground">
                                    {a.roleTitle}
                                  </p>
                                </Link>
                              </div>
                            </div>
                          </div>
                          <ScoreRing value={potentialFit} tone={tier.tone} size="sm" />
                        </div>

                        <div className="mt-3 flex items-center gap-3 text-[11px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <BriefcaseBusiness className="h-3 w-3" />
                            {yoe}y
                          </span>

                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" />
                            {appliedDate}
                          </span>
                        </div>

                        <div className="mt-4 space-y-2.5">
                          {bars.map((b) => (
                            <div key={b.label}>
                              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                                <span>{b.label}</span>
                                <span>{(b.pct / 10).toFixed(1)}</span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-progress-track)]">
                                <div
                                  className={cn('h-full rounded-full', barColorClass(tier.tone))}
                                  style={{ width: `${b.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 flex items-center justify-end border-t border-border pt-3">
                          <div className="inline-flex items-center gap-2">
                            <Link to={resolveProfilePath(a)}>
                              <button
                                type="button"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white text-muted hover:text-foreground dark:bg-white/5"
                                aria-label="View profile"
                              >
                                <Eye className="h-3.5 w-3.5 text-[var(--color-cta)]" />
                              </button>
                            </Link>

                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
                <table className="w-full min-w-[76rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted-surface/35">
                      <th
                        scope="col"
                        className="whitespace-nowrap min-w-[16rem] px-3 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                      >
                        Candidate
                      </th>
                      <th
                        scope="col"
                        className="whitespace-nowrap min-w-[9rem] px-3 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                      >
                        SARA Match
                      </th>
                      <th
                        scope="col"
                        colSpan={3}
                        className="min-w-[31.5rem] px-3 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                      >
                        Top skills breakdown
                      </th>

                      <th
                        scope="col"
                        className="min-w-[7rem] px-3 py-3 pr-4 text-right text-[10px] font-semibold uppercase tracking-[0.12em] text-muted"
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageSlice.map((a, i) => {
                      const rank = (page - 1) * PAGE_SIZE + i + 1;
                      const { potentialFit } = buildApplicantMetrics(a);
                      const tier = fitTierForScore(potentialFit);
                      const bars = buildJobRowSkillBars(a);
                      const yoeLabel =
                        typeof a.yearsExperience === 'number' &&
                        Number.isFinite(a.yearsExperience) &&
                        a.yearsExperience > 0
                          ? `${a.yearsExperience.toFixed(1)}y`
                          : null;
                      const stage = stageLabel(a);
                      const appliedDate = a.appliedAt ? formatPostedDate(a.appliedAt) : 'N/A';
                      const locationLabel = applicantLocationLabel(a);
                      const roleLabel = a.roleTitle?.trim() || job.title || 'Candidate';
                      const finalLocation =
                        locationLabel !== 'N/A'
                          ? locationLabel
                          : (job.location?.trim() || null);

                      return (
                        <tr
                          key={a.id}
                          className="border-b border-border bg-background/80 transition-colors last:border-b-0 hover:bg-muted-surface/30"
                        >
                          <td className="relative align-middle min-w-[16rem] px-3 py-3">
                            <div className={cn('absolute left-0 top-0 h-full w-1', rowAccentClass(rank))} />
                            <div className="flex min-w-0 items-center gap-3">
                              <div className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold shadow-sm', rankBadgeClass(rank))}>
                                {rank}
                              </div>
                              <div className="min-w-0">
                                <Link
                                  to={resolveProfilePath(a)}
                                  className="group block min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] focus-visible:ring-offset-1"
                                >
                                  <p className="font-semibold leading-tight text-foreground transition-colors group-hover:text-[var(--color-primary)]">
                                    {a.fullName?.trim() || 'Candidate'}
                                  </p>
                                  <p className="mt-1 line-clamp-1 text-[11px] text-muted transition-colors group-hover:text-foreground">
                                    {roleLabel}
                                  </p>
                                </Link>
                                <div className="mt-1 flex items-center gap-3 text-[11px] text-muted">
                                  {yoeLabel ? (
                                    <span className="inline-flex items-center gap-1">
                                      <BriefcaseBusiness className="h-3 w-3" />
                                      {yoeLabel}
                                    </span>
                                  ) : null}

                                  <span className="inline-flex items-center gap-1">
                                    <CalendarClock className="h-3 w-3" />
                                    {appliedDate}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="align-middle min-w-[9rem] px-3 py-3">
                            <div className="flex items-center gap-2">
                              <ScoreRing
                                value={potentialFit}
                                tone={tier.tone}
                                size="sm"
                              />
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">SARA SCORE</p>
                                <p className="text-base font-bold tabular-nums text-foreground">
                                  {potentialFit}
                                  <span className="text-xs text-muted"> /100</span>
                                </p>
                                <span
                                  className={cn(
                                    'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]',
                                    scorePillClass(potentialFit),
                                  )}
                                >
                                  {tier.label}
                                </span>
                              </div>
                            </div>
                          </td>
                          {bars.map((b) => (
                            <td
                              key={b.label}
                              className="align-middle min-w-[10.5rem] px-3 py-3"
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                                <span>{b.label}</span>
                                <span className="text-[11px] tabular-nums">{(b.pct / 10).toFixed(1)}</span>
                              </div>
                              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-progress-track)]">
                                <div
                                  className={cn(
                                    'h-full rounded-full transition-[width] duration-500',
                                    barColorClass(tier.tone),
                                  )}
                                  style={{ width: `${b.pct}%` }}
                                />
                              </div>
                            </td>
                          ))}

                          <td className="align-middle min-w-[7rem] px-3 py-3 pr-4 text-right">
                            <div className="inline-flex items-center gap-2 text-muted">
                              <Link to={resolveProfilePath(a)}>
                                <button
                                  type="button"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white hover:text-foreground dark:bg-white/5"
                                  aria-label="View profile"
                                  title="View profile"
                                >
                                  <Eye className="h-3.5 w-3.5 text-[var(--color-cta)]" />
                                </button>
                              </Link>

                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <PaginationBar
              page={page}
              totalPages={totalPages}
              onPage={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
