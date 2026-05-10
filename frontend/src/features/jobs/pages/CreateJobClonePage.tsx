import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star } from 'lucide-react';
import { useJobs } from '@/features/jobs/hooks/useJobs';
import { useRolePins } from '@/features/jobs/hooks/useRolePins';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import {
  EMPLOYMENT_OPTIONS,
  WORK_TYPE_OPTIONS,
  emptyDraft,
  inferOnboarding,
  inferSalary,
  inferYears,
  isoPlusDays,
  todayIso,
} from '@/features/jobs/createjob/draftHelpers';
import type { Draft, EmploymentType, WorkType } from '@/features/jobs/createjob/draftTypes';
import { DEFAULT_MATCH_THRESHOLD } from '@/features/jobs/services/createJobPayload';
import { Pill } from '@/shared/ui/Pill';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { cn } from '@/shared/ui/cn';
import type { Job, JobStatus } from '@/shared/types/domain';

type Phase = 'pick' | 'draft';
type StatusFilter = 'all' | 'open' | 'closed';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
];


function statusTone(status: JobStatus) {
  if (status === 'open') return 'good' as const;
  if (status === 'paused' || status === 'draft') return 'warn' as const;
  return 'neutral' as const;
}

function parseSeniority(title: string): string {
  const m = /\b(Principal|Staff|Senior|Lead|Junior|Mid)\b/i.exec(title);
  if (!m) return 'Mid';
  const w = m[1];
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function stripCloneSuffix(title: string): string {
  return title.replace(/\s*\(\d+\)\s*$/, '').trim();
}

function asWorkType(value: string | undefined): WorkType {
  return WORK_TYPE_OPTIONS.includes(value as WorkType) ? (value as WorkType) : 'Onsite';
}

function asEmploymentType(value: string | undefined): EmploymentType {
  return EMPLOYMENT_OPTIONS.includes(value as EmploymentType)
    ? (value as EmploymentType)
    : 'Full-time';
}

function postedAgo(iso?: string): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const days = Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
  if (days === 0) return 'Posted today';
  if (days === 1) return 'Posted 1d ago';
  if (days < 30) return `Posted ${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `Posted ${months}mo ago`;
  return `Posted ${Math.floor(months / 12)}y ago`;
}

function draftFromJob(job: Job): Draft {
  const base = emptyDraft();
  const title = stripCloneSuffix(job.title) || base.title;
  const seniority = parseSeniority(title);
  const currency = job.salaryRange?.currency?.trim() || 'INR';
  const inferred = inferSalary(seniority, currency);
  const yearsFromJob = Number(job.requiredExperienceYears);
  const salaryMin = job.salaryRange?.min ?? inferred.min;
  const salaryMax = job.salaryRange?.max ?? inferred.max;

  return {
    ...base,
    title,
    department: job.department || base.department,
    location: job.location || '',
    workType: asWorkType(job.workType),
    employmentType: asEmploymentType(job.employmentType),
    seniority,
    requiredExperienceYears: Number.isFinite(yearsFromJob) && yearsFromJob > 0 ? yearsFromJob : inferYears(seniority),
    salaryMin: Math.max(0, Math.round(salaryMin ?? inferred.min)),
    salaryMax: Math.max(0, Math.round(salaryMax ?? inferred.max)),
    salaryCurrency: currency.toUpperCase(),
    openingDate: todayIso(),
    closingDate: isoPlusDays(45),
    coreSkills: Array.isArray(job.coreSkills) ? [...job.coreSkills] : [],
    threshold: job.matchThreshold ?? DEFAULT_MATCH_THRESHOLD,
    onboardingTraining: inferOnboarding(seniority),
    description: job.description || `${title} role at our team.`,
  };
}

export function CreateJobClonePage() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('pick');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  const { data: jobs, isLoading, isError, error, refetch } = useJobs();
  const { isPinned } = useRolePins();

  const visibleJobs = useMemo(() => {
    const list = jobs ?? [];
    const q = search.trim().toLowerCase();
    const filtered = list.filter((job) => {
      if (statusFilter === 'open' && job.status !== 'open') return false;
      if (statusFilter === 'closed' && job.status !== 'closed') return false;
      if (!q) return true;
      const hay = `${job.title} ${job.department ?? ''} ${job.location ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
    return [...filtered].sort((a, b) => {
      const ap = isPinned(a.id) ? 1 : 0;
      const bp = isPinned(b.id) ? 1 : 0;
      if (ap !== bp) return bp - ap;
      const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (at !== bt) return bt - at;
      return a.title.localeCompare(b.title);
    });
  }, [jobs, search, statusFilter, isPinned]);

  if (phase === 'draft' && selectedJob) {
    return (
      <CreateJobDraftStep
        initialDraft={draftFromJob(selectedJob)}
        onBack={() => {
          setSelectedJob(null);
          setPhase('pick');
        }}
        backLabel="Pick a different role"
      />
    );
  }

  return (
    <div className="max-w-4xl px-10 py-10">
      <button
        type="button"
        onClick={() => navigate('/jobs/create')}
        className="tb-focus mb-6 text-[13px] text-muted hover:text-ink"
      >
        ← Choose a different start
      </button>
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-2">
        Clone a past role
      </div>
      <h1 className="text-[28px] font-semibold tracking-tight text-ink">Pick a role to clone</h1>
      <p className="mt-2 max-w-2xl text-[13px] text-muted">
        We&apos;ll pre-fill the new draft from this role&apos;s title, skills, location, salary range, and threshold. You&apos;ll add fresh evaluation weights, dates, and Stage 2 questions before publishing.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-2" aria-hidden />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, department, or location"
            className="tb-focus h-9 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none placeholder:text-muted"
          />
        </div>
        <div className="flex gap-1 rounded-md border border-line bg-surface-2 p-0.5">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={cn(
                'tb-focus inline-flex items-center rounded px-2.5 py-1 text-[12.5px] font-medium transition',
                statusFilter === opt.value ? 'bg-surface text-ink shadow-sm' : 'bg-transparent text-muted hover:text-ink',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        {isLoading ? (
          <LoadingBlock label="Loading roles" />
        ) : isError ? (
          <ErrorBlock message={error?.message ?? 'Could not load roles'} onRetry={() => void refetch()} />
        ) : visibleJobs.length === 0 ? (
          <EmptyBlock title="No matching roles" detail="Try a different search or status filter." />
        ) : (
          <ul className="flex flex-col gap-2">
            {visibleJobs.map((job) => {
              const pinned = isPinned(job.id);
              const meta = [job.department, job.location, job.workType].filter(Boolean).join(' · ');
              return (
                <li key={job.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedJob(job);
                      setPhase('draft');
                    }}
                    className="group flex w-full items-center gap-3 rounded-md border border-line bg-surface px-4 py-3 text-left shadow-sm transition hover:border-accent-line hover:bg-surface-2 hover:shadow-md"
                  >
                    <Pill tone={statusTone(job.status)}>{job.status}</Pill>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {pinned && <Star className="h-3 w-3 flex-shrink-0 text-warn" fill="currentColor" aria-hidden />}
                        <span className="truncate text-[14px] font-semibold tracking-tight text-ink">
                          {job.title}
                        </span>
                      </div>
                      {meta && <div className="mt-0.5 truncate text-[12px] text-muted">{meta}</div>}
                    </div>
                    <div className="hidden flex-shrink-0 text-right text-[11px] text-muted-2 sm:block">
                      {postedAgo(job.createdAt)}
                    </div>
                    <span className="hidden flex-shrink-0 text-[12px] font-medium text-accent-hover opacity-0 transition group-hover:opacity-100 sm:inline">
                      use →
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
