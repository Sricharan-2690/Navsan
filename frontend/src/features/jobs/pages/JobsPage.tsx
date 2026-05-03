import { Link } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, Check, Copy, ExternalLink, Link2, MapPin, Search, Share2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useJobs } from '@/features/jobs/hooks/useJobs';
import type { Job } from '@/shared/types/domain';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/ui/cn';
import { formatDate } from '@/shared/lib/format';

function formatExperience(value?: string) {
  if (!value) return 'Not specified';
  const years = Number(value);
  if (!Number.isFinite(years)) return value;
  return years === 1 ? '1 year' : `${years} years`;
}

function formatSalary(job: Job) {
  const range = job.salaryRange;
  if (!range?.min && !range?.max) return 'Not disclosed';
  const currency = range.currency || 'INR';
  const formatter = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
  const min = typeof range.min === 'number' ? formatter.format(range.min) : '—';
  const max = typeof range.max === 'number' ? formatter.format(range.max) : '—';
  return `${min} - ${max}${range.period ? ` / ${range.period}` : ''}`;
}

function departmentAccent(job: Job) {
  const department = `${job.department} ${job.title}`.toLowerCase();
  if (department.includes('engineer') || department.includes('engineering') || department.includes('ai') || department.includes('ml')) {
    return {
      bar: 'from-cyan-500 via-sky-500 to-blue-500',
      wash: 'from-cyan-50/80 via-white to-blue-50/70',
      badge: 'border-cyan-200 bg-cyan-50 text-cyan-700',
      title: 'group-hover:text-accent-hover',
    };
  }
  if (department.includes('design') || department.includes('product')) {
    return {
      bar: 'from-violet-500 via-fuchsia-500 to-rose-500',
      wash: 'from-violet-50/75 via-white to-rose-50/60',
      badge: 'border-violet-200 bg-violet-50 text-violet-700',
      title: 'group-hover:text-violet-700',
    };
  }
  if (department.includes('sales') || department.includes('business')) {
    return {
      bar: 'from-amber-500 via-orange-500 to-red-500',
      wash: 'from-amber-50/80 via-white to-orange-50/70',
      badge: 'border-amber-200 bg-amber-50 text-amber-700',
      title: 'group-hover:text-accent-hover',
    };
  }
  return {
    bar: 'from-emerald-500 via-teal-500 to-cyan-500',
    wash: 'from-emerald-50/75 via-white to-cyan-50/70',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    title: 'group-hover:text-emerald-700',
  };
}

function buildApplyUrl(jobId: string) {
  if (typeof window === 'undefined') return `/apply/${jobId}`;
  return `${window.location.origin}/apply/${jobId}`;
}

function buildJdText(job: Job) {
  return [
    job.title,
    job.department ? `Department: ${job.department}` : null,
    job.location ? `Location: ${job.location}` : null,
    job.workType ? `Work type: ${job.workType}` : null,
    job.employmentType ? `Employment: ${job.employmentType}` : null,
    `Stage 1 threshold: ${job.matchThreshold ?? 75}%`,
    job.coreSkills.length ? `Core skills: ${job.coreSkills.join(', ')}` : null,
    job.description,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildJdSummary(job: Job) {
  const summary = [
    job.title,
    job.department ? `Department: ${job.department}` : null,
    job.workType ? `Work arrangement: ${job.workType}` : null,
    job.employmentType ? `Employment: ${job.employmentType}` : null,
    job.requiredExperienceYears ? `Experience: ${formatExperience(job.requiredExperienceYears)}` : null,
    `Stage 1 threshold: ${job.matchThreshold ?? 75}%`,
    job.coreSkills.length ? `Core skills: ${job.coreSkills.slice(0, 8).join(', ')}` : null,
  ].filter(Boolean);
  return summary.join(' · ');
}

function ShareJobDialog({
  copied,
  job,
  onClose,
  onCopy,
}: {
  copied: 'link' | 'jd' | null;
  job: Job;
  onClose: () => void;
  onCopy: (target: 'link' | 'jd') => void;
}) {
  const applyUrl = buildApplyUrl(job.id);
  const jdSummary = buildJdSummary(job);
  const isClosed = job.status === 'closed';

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 px-4 py-8 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
    >
      <section className="w-full max-w-xl overflow-hidden rounded-[24px] border border-white/45 bg-white shadow-[0_34px_90px_-35px_rgba(15,23,42,0.95)]">
        <div className="flex items-start justify-between gap-5 border-b border-line bg-[linear-gradient(135deg,#ffffff_0%,#fff7ed_52%,#eff6ff_100%)] px-6 py-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent-hover">Share role</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Share job details</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Send the JD summary and candidate apply link without leaving the hiring workspace.
            </p>
          </div>
          <button
            aria-label="Close share dialog"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-white/80 text-muted transition hover:border-accent-line hover:text-ink"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">JD summary</span>
              <span className="rounded-full border border-line bg-raised px-2.5 py-1 text-[11px] font-semibold text-muted">
                {job.department || 'General'}
              </span>
            </div>
            <div className="max-h-40 overflow-auto rounded-xl border border-line bg-slate-50 px-4 py-3 text-sm leading-6 text-ink">
              {jdSummary}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Candidate apply URL</span>
              {isClosed ? <span className="text-xs font-semibold text-bad">Closed to new applicants</span> : null}
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
              <Link2 className="h-4 w-4 shrink-0 text-muted" />
              <p className="min-w-0 flex-1 truncate font-mono text-sm text-ink">{applyUrl}</p>
            </div>
          </div>
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-line bg-raised/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Button onClick={onClose}>Close</Button>
          <div className="flex flex-wrap gap-2">
            <Button
              icon={copied === 'jd' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              onClick={() => onCopy('jd')}
            >
              {copied === 'jd' ? 'JD copied' : 'Copy JD'}
            </Button>
            <Button
              disabled={isClosed}
              icon={copied === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              onClick={() => onCopy('link')}
              variant="primary"
            >
              {copied === 'link' ? 'Link copied' : 'Copy apply link'}
            </Button>
            {!isClosed ? (
              <a href={applyUrl} rel="noreferrer" target="_blank">
                <Button icon={<ExternalLink className="h-4 w-4" />}>Open</Button>
              </a>
            ) : null}
          </div>
        </footer>
      </section>
    </div>
  );
}

function BreakdownBar({ reviewed, pending }: { reviewed: number; pending: number }) {
  const total = Math.max(reviewed + pending, 1);
  const reviewedPct = Math.round((reviewed / total) * 100);
  const pendingPct = Math.max(0, 100 - reviewedPct);

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Candidate breakdown · {reviewed + pending}</p>
        <p className="text-sm font-bold text-ink">{reviewedPct}% reviewed</p>
      </div>
      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-slate-200">
        <span className="bg-emerald-500" style={{ width: `${reviewedPct}%` }} />
        <span className="bg-amber-400" style={{ width: `${pendingPct}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {reviewed} evaluated
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          {pending} pending review
        </span>
      </div>
    </div>
  );
}

function JobCard({ job, onShare }: { job: Job; onShare: (job: Job) => void }) {
  const accent = departmentAccent(job);
  const pending = Math.max(job.pendingCandidatesCount, 0);
  const reviewed = Math.max(job.evaluatedCount, 0);
  const total = Math.max(job.appliedCount, reviewed + pending);
  const chips = [job.workType || 'Hybrid', job.employmentType || 'Full-time', formatExperience(job.requiredExperienceYears)];

  return (
    <article
      className={cn(
        'group relative overflow-hidden rounded-[22px] border border-line bg-gradient-to-br p-[1px] shadow-[0_24px_70px_-46px_rgba(15,23,42,0.9)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_30px_70px_-42px_rgba(15,23,42,0.95)]',
        accent.wash,
      )}
    >
      <div className={cn('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', accent.bar)} />
      <div className="relative flex min-h-full flex-col rounded-[21px] bg-white/82 p-4 backdrop-blur">
        <header>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <span className={cn('inline-flex rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]', accent.badge)}>
                {job.department || 'General'}
              </span>
              <Link className={cn('mt-2.5 block text-lg font-bold leading-snug text-ink transition', accent.title)} to={`/jobs/${job.id}`}>
                {job.title}
              </Link>
            </div>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white/80 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted transition hover:border-accent-line hover:bg-accent-soft hover:text-accent-hover"
              onClick={() => onShare(job)}
              type="button"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>
          <p className="mt-2.5 text-sm font-semibold text-ink">{formatSalary(job)}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {job.location || 'Location N/A'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDate(job.closingDate)}
            </span>
          </div>
        </header>

        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700" key={chip}>
              {chip}
            </span>
          ))}
          <span className="rounded-md bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-accent-hover">
            Threshold {job.matchThreshold ?? 75}%
          </span>
        </div>

        <section className="mt-4 border-t border-line/80 pt-3.5" aria-label="Candidate breakdown summary">
          <BreakdownBar pending={total - reviewed} reviewed={reviewed} />
        </section>

        <footer className="mt-4 flex items-center justify-end border-t border-line/80 pt-3.5">
          <Link className="inline-flex items-center gap-2 text-sm font-semibold text-muted transition hover:text-accent-hover" to={`/jobs/${job.id}`}>
            View candidates
            <span className="grid h-8 w-8 place-items-center rounded-full border border-blue-200 bg-white text-blue-600">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </Link>
        </footer>
      </div>
    </article>
  );
}

export function JobsPage() {
  const [search, setSearch] = useState('');
  const [shareJob, setShareJob] = useState<Job | null>(null);
  const [copied, setCopied] = useState<'link' | 'jd' | null>(null);
  const jobsQuery = useJobs();
  const jobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return jobsQuery.data ?? [];
    return (jobsQuery.data ?? []).filter((job) =>
      [job.title, job.department, job.location, job.coreSkills.join(' ')].join(' ').toLowerCase().includes(term),
    );
  }, [jobsQuery.data, search]);

  useEffect(() => {
    if (!shareJob) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShareJob(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shareJob]);

  async function copyShareTarget(target: 'link' | 'jd') {
    if (!shareJob) return;
    const text = target === 'link' ? buildApplyUrl(shareJob.id) : buildJdText(shareJob);
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(target);
      window.setTimeout(() => setCopied(null), 1400);
    } catch {
      setCopied(null);
    }
  }

  return (
    <section>
      {shareJob ? (
        <ShareJobDialog
          copied={copied}
          job={shareJob}
          onClose={() => {
            setShareJob(null);
            setCopied(null);
          }}
          onCopy={(target) => void copyShareTarget(target)}
        />
      ) : null}

      <div className="mb-6 overflow-hidden rounded-[24px] border border-line bg-[linear-gradient(135deg,#ffffff_0%,#fff7ed_48%,#eff6ff_100%)] px-5 py-5 shadow-[0_24px_70px_-52px_rgba(15,23,42,0.75)] sm:px-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-line bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-accent-hover">
              <BriefcaseBusiness className="h-3.5 w-3.5" />
              {jobs.length} {jobs.length === 1 ? 'role' : 'roles'}
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink">Hiring workspace</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              Review active roles, share candidate links, and move applicants through human-led decisions.
            </p>
          </div>
          <div className="flex w-full max-w-md items-center gap-2 rounded-full border border-line bg-white/82 px-4 shadow-sm">
            <Search className="h-4 w-4 text-muted" />
            <input
              className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search jobs, teams, locations, skills"
              value={search}
            />
          </div>
        </div>
      </div>

      {jobsQuery.isLoading ? <LoadingBlock label="Loading jobs" /> : null}
      {jobsQuery.isError ? (
        <ErrorBlock message={jobsQuery.error.message} onRetry={() => void jobsQuery.refetch()} />
      ) : null}
      {!jobsQuery.isLoading && !jobsQuery.isError && jobs.length === 0 ? (
        <EmptyBlock title="No jobs found" detail="Create a job or adjust your search." />
      ) : null}
      {jobs.length > 0 ? (
        <div className="grid gap-5 xl:grid-cols-2 min-[1400px]:grid-cols-3">
          {jobs.map((job) => (
            <JobCard job={job} key={job.id} onShare={setShareJob} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
