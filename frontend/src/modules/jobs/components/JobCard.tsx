import { type MouseEvent, useCallback, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  CalendarDays,
  MapPin,
} from 'lucide-react';
import type { Job } from '@/modules/jobs/types';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

type JobCardProps = {
  job: Job;
  viewMode?: 'grid' | 'list';
};

function formatDate(dateLike?: string) {
  if (!dateLike) return 'Not set';
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return String(dateLike);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatSalary(job: Job) {
  const range = job.salaryRange;
  if (!range?.min && !range?.max) return 'Not disclosed';
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: range.currency || 'INR',
    maximumFractionDigits: 0,
  });
  const min = typeof range.min === 'number' ? formatter.format(range.min) : '—';
  const max = typeof range.max === 'number' ? formatter.format(range.max) : '—';
  const period = range.period ? ` / ${range.period}` : '';
  return `${min} - ${max}${period}`;
}

function formatExperience(value?: string) {
  if (!value) return 'Not specified';
  const years = Number(value);
  if (!Number.isFinite(years)) return value;
  if (years === 1) return '1 year';
  return `${years} years`;
}

function accentByDepartment(job: Job) {
  const department = (job.department ?? '').trim().toLowerCase();
  const icon = (job.departmentIcon ?? '').trim().toLowerCase();
  const byDepartment = department;

  // Department-first mapping (authoritative source)
  if (byDepartment.includes('engineering') || byDepartment.includes('engineer') || byDepartment.includes('tech')) {
    return {
      topBar: 'from-cyan-500 via-sky-500 to-blue-500',
      card: 'from-cyan-50/85 via-white to-blue-50/70 dark:from-cyan-900/20 dark:via-slate-900 dark:to-blue-900/20',
      badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-200 dark:ring-cyan-400/25',
    };
  }
  if (byDepartment.includes('product') || byDepartment.includes('prodct')) {
    return {
      topBar: 'from-violet-500 via-purple-500 to-fuchsia-500',
      card: 'from-violet-50/85 via-white to-fuchsia-50/70 dark:from-violet-900/25 dark:via-slate-900 dark:to-fuchsia-900/20',
      badge: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-400/25',
    };
  }
  if (byDepartment.includes('marketing')) {
    return {
      topBar: 'from-pink-500 via-rose-500 to-orange-500',
      card: 'from-pink-50/85 via-white to-orange-50/70 dark:from-pink-900/20 dark:via-slate-900 dark:to-orange-900/20',
      badge: 'bg-pink-50 text-pink-700 ring-pink-200 dark:bg-pink-500/15 dark:text-pink-200 dark:ring-pink-400/25',
    };
  }
  if (byDepartment.includes('design') || byDepartment.includes('creative')) {
    return {
      topBar: 'from-rose-500 via-orange-500 to-amber-500',
      card: 'from-rose-50/85 via-white to-amber-50/70 dark:from-rose-900/20 dark:via-slate-900 dark:to-amber-900/20',
      badge: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/25',
    };
  }
  if (byDepartment.includes('sales') || byDepartment.includes('business')) {
    return {
      topBar: 'from-amber-500 via-orange-500 to-red-500',
      card: 'from-amber-50/85 via-white to-red-50/70 dark:from-amber-900/20 dark:via-slate-900 dark:to-red-900/20',
      badge: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/25',
    };
  }
  if (byDepartment.includes('data')) {
    return {
      topBar: 'from-indigo-500 via-blue-500 to-cyan-500',
      card: 'from-indigo-50/85 via-white to-cyan-50/70 dark:from-indigo-900/20 dark:via-slate-900 dark:to-cyan-900/20',
      badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:ring-indigo-400/25',
    };
  }

  // Fallback on icon only when department text is generic/missing
  if (icon === 'engineering') {
    return {
      topBar: 'from-cyan-500 via-sky-500 to-blue-500',
      card: 'from-cyan-50/85 via-white to-blue-50/70 dark:from-cyan-900/20 dark:via-slate-900 dark:to-blue-900/20',
      badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-200 dark:ring-cyan-400/25',
    };
  }
  if (icon === 'product') {
    return {
      topBar: 'from-violet-500 via-purple-500 to-fuchsia-500',
      card: 'from-violet-50/85 via-white to-fuchsia-50/70 dark:from-violet-900/25 dark:via-slate-900 dark:to-fuchsia-900/20',
      badge: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-400/25',
    };
  }
  if (icon === 'design') {
    return {
      topBar: 'from-rose-500 via-orange-500 to-amber-500',
      card: 'from-rose-50/85 via-white to-amber-50/70 dark:from-rose-900/20 dark:via-slate-900 dark:to-amber-900/20',
      badge: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/25',
    };
  }
  if (icon === 'data') {
    return {
      topBar: 'from-indigo-500 via-blue-500 to-cyan-500',
      card: 'from-indigo-50/85 via-white to-cyan-50/70 dark:from-indigo-900/20 dark:via-slate-900 dark:to-cyan-900/20',
      badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:ring-indigo-400/25',
    };
  }
  return {
    topBar: 'from-emerald-500 via-teal-500 to-cyan-500',
    card: 'from-emerald-50/85 via-white to-cyan-50/70 dark:from-emerald-900/20 dark:via-slate-900 dark:to-cyan-900/20',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/25',
  };
}

export function JobCard({ job, viewMode = 'grid' }: JobCardProps) {
  const [applyDialogOpen, setApplyDialogOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'link' | 'jd' | null>(null);
  const applyDialogTitleId = useId();
  const accent = accentByDepartment(job);
  const totalCandidates = Math.max(
    job.appliedCount ?? 0,
    job.candidateCount ?? 0,
    (job.evaluatedCount ?? 0) + (job.pendingCandidatesCount ?? 0),
    1,
  );
  const strongCount = Math.max(
    Math.min(
      Math.round(totalCandidates * Math.max(Math.min((job.matchThreshold ?? 50) / 100, 0.9), 0.2) * 0.55),
      totalCandidates,
    ),
    0,
  );
  const goodCount = Math.max(Math.min((job.evaluatedCount ?? 0) - strongCount, totalCandidates - strongCount), 0);
  const reviewCount = Math.max(totalCandidates - strongCount - goodCount, 0);
  const strengthPct = Math.max(
    Math.min(Math.round(((strongCount + goodCount * 0.65) / totalCandidates) * 100), 100),
    0,
  );
  const appliedCount = job.appliedCount ?? job.candidateCount ?? 0;
  const appliedPct = Math.max(Math.min(appliedCount * 20, 100), appliedCount > 0 ? 12 : 0);
  function getExternalApplyLink() {
    if (typeof window === 'undefined') return `/apply/${job.id}`;
    return `${window.location.origin}/apply/${job.id}`;
  }

  const externalApplyLink = getExternalApplyLink();
  const jdSummary =
    job.description?.trim() ||
    job.descriptionPreview?.trim() ||
    job.requirements?.trim() ||
    `${job.title} role in ${job.department || 'General'} at ${job.location || 'N/A'}.`;

  const copyTextToClipboard = useCallback(async (value: string, field: 'link' | 'jd') => {
    try {
      if (
        typeof window !== 'undefined' &&
        window.isSecureContext &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(value);
      } else if (typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('execCommand copy failed');
      } else {
        throw new Error('Clipboard unavailable');
      }

      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      window.prompt('Copy text', value);
    }
  }, []);

  function openApplyDialog(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    setCopiedField(null);
    setApplyDialogOpen(true);
  }

  function closeApplyDialog() {
    setApplyDialogOpen(false);
    setCopiedField(null);
  }

  useEffect(() => {
    if (!applyDialogOpen) return;
    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setApplyDialogOpen(false);
        setCopiedField(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyDialogOpen]);

  return (
    <div className="group relative block w-full">
      <Link
        to={`/jobs/${job.id}`}
        className={cn(
          'glass-panel-strong relative overflow-hidden border border-border/70 bg-gradient-to-br transition-all duration-200 hover:border-[var(--color-primary)]/30 hover:shadow-[var(--shadow-soft)]',
          accent.card,
          viewMode === 'grid'
            ? 'flex flex-col rounded-3xl p-5 hover:-translate-y-1'
            : 'flex flex-col rounded-2xl p-4 hover:-translate-y-0.5',
        )}
      >
        {viewMode === 'list' ? (
          <div className="relative pl-4 pr-1">
            <div
              className={cn(
                'absolute left-0 top-1/2 h-10 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b',
                accent.topBar,
              )}
            />
            <div className="grid items-center gap-3 lg:grid-cols-[minmax(0,1.65fr)_auto_auto_auto_auto_auto]">
              <header className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
                  <span
                    className={cn(
                      'inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ring-1',
                      accent.badge,
                    )}
                  >
                    {job.department || 'General'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {job.location || 'Location N/A'}
                  </span>
                </div>
                <h3 className="mt-1 truncate text-[1.05rem] font-bold leading-snug tracking-tight text-foreground group-hover:text-[var(--color-primary)]">
                  {job.title}
                </h3>
              </header>

              <div className="flex items-center gap-1.5">
                <span className="inline-flex rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                  {job.workType || 'Hybrid'}
                </span>
                <span className="inline-flex rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                  {job.employmentType || 'Full-time'}
                </span>
              </div>

              <p className="text-xs font-semibold text-foreground">{formatSalary(job)}</p>

              <div className="min-w-[126px]">
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/15">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${appliedPct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] font-semibold text-muted">{appliedCount} applied</p>
              </div>

              <button
                type="button"
                onClick={openApplyDialog}
                className="inline-flex h-7 items-center rounded-full border border-border/70 bg-white/70 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted transition-colors hover:bg-white dark:bg-white/10 dark:hover:bg-white/15"
              >
                Share
              </button>

              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-muted ring-1 ring-border/70 dark:bg-white/10">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        ) : (
          <>
            <div
              className={cn(
                'absolute inset-x-0 top-0 z-20 h-2 bg-gradient-to-r',
                accent.topBar,
              )}
            />
            <header className="space-y-2 pr-8">
              <div className="flex items-start justify-between gap-3 pt-2">
                <div className="space-y-2">
                  <span
                    className={cn(
                      'inline-flex rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ring-1',
                      accent.badge,
                    )}
                  >
                    {job.department || 'General'}
                  </span>
                  <h3 className="text-[1.25rem] font-bold leading-[1.2] tracking-tight text-foreground group-hover:text-[var(--color-primary)]">
                    {job.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={openApplyDialog}
                  className="inline-flex h-7 items-center rounded-full border border-border/70 bg-white/70 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted transition-colors hover:bg-white dark:bg-white/10 dark:hover:bg-white/15"
                >
                  Share
                </button>
              </div>
              <p className="text-base font-semibold text-foreground">
                {formatSalary(job)}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium leading-normal text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
                  {job.location || 'Location N/A'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
                  {formatDate(job.closingDate || job.createdAt)}
                </span>
              </div>
            </header>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                job.workType || 'Hybrid',
                job.employmentType || 'Full-time',
                formatExperience(job.requiredExperienceYears),
              ].map((chip) => (
                <span
                  key={chip}
                  className="inline-flex rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200"
                >
                  {chip}
                </span>
              ))}
            </div>

            <section className="mt-5 border-t border-border/70 pt-4" aria-label="Candidate breakdown summary">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                  Candidate Breakdown · {totalCandidates}
                </p>
                <p className="text-sm font-bold text-foreground">{strengthPct}% Strong Fit</p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/15">
                <div className="flex h-full w-full">
                  <div
                    className="bg-emerald-500"
                    style={{ width: `${(strongCount / totalCandidates) * 100}%` }}
                  />
                  <div
                    className="bg-sky-500"
                    style={{ width: `${(goodCount / totalCandidates) * 100}%` }}
                  />
                  <div
                    className="bg-amber-400"
                    style={{ width: `${(reviewCount / totalCandidates) * 100}%` }}
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {strongCount} Strong Fit
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  {goodCount} Good Fit
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  {reviewCount} Needs Review
                </span>
              </div>
            </section>

            <footer className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
              <span className="text-sm font-medium text-muted">View candidates</span>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-muted ring-1 ring-border/70 dark:bg-white/10">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </footer>
          </>
        )}
      </Link>

      {applyDialogOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
              role="presentation"
              onClick={closeApplyDialog}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={applyDialogTitleId}
                className="glass-panel-strong w-full max-w-md rounded-3xl border border-border p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h2
                  id={applyDialogTitleId}
                  className="text-lg font-semibold text-foreground"
                >
                  Share job details
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Copy the JD and apply URL to share this role.
                </p>
                <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-muted">
                  JD Summary
                </label>
                <textarea
                  readOnly
                  value={jdSummary}
                  className="mt-1 h-28 w-full resize-none rounded-lg border border-border bg-muted-surface px-3 py-2 text-sm text-foreground"
                  onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                />
                <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-muted">
                  Apply URL
                </label>
                <input
                  readOnly
                  value={externalApplyLink}
                  className="mt-1 w-full rounded-lg border border-border bg-muted-surface px-3 py-2 font-mono text-sm text-foreground"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="outline" onClick={closeApplyDialog}>
                    Close
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-1.5"
                    onClick={(e) => {
                      e.preventDefault();
                      void copyTextToClipboard(jdSummary, 'jd');
                    }}
                  >
                    {copiedField === 'jd' ? (
                      <>
                        <Check className="h-4 w-4" />
                        JD Copied
                      </>
                    ) : (
                      'Copy JD'
                    )}
                  </Button>
                  <Button
                    type="button"
                    className="gap-1.5"
                    onClick={(e) => {
                      e.preventDefault();
                      void copyTextToClipboard(externalApplyLink, 'link');
                    }}
                  >
                    {copiedField === 'link' ? (
                      <>
                        <Check className="h-4 w-4" />
                        Link Copied
                      </>
                    ) : (
                      'Copy apply link'
                    )}
                  </Button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
