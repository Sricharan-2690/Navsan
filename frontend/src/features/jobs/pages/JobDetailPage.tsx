import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArchiveX,
  Check,
  Copy,
  ExternalLink,
  Search,
  SlidersHorizontal,
  UserRoundCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCloseJob, useJob, useJobApplicants } from '@/features/jobs/hooks/useJobs';
import {
  applicantFilterOptions,
  applicantSortOptions,
  filterAndSortApplicants,
  type ApplicantFilter,
  type ApplicantSort,
} from '@/features/jobs/services/applicantControls';
import { Button } from '@/shared/ui/Button';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { StatusChip } from '@/shared/ui/StatusChip';
import { formatDate, formatScore } from '@/shared/lib/format';
import { describeWorkflow, getApplicantWorkflowPhase } from '@/shared/lib/workflow';
import type { JobApplicant } from '@/shared/types/domain';

function stageOutcomeClass(phase: string): string {
  if (phase === 'stage1_not_progressed') return 'border-slate-300 bg-slate-100 text-slate-700';
  if (phase === 'ready_for_review') return 'border-emerald-200 bg-emerald-50 text-good';
  if (phase === 'awaiting_stage2' || phase === 'stage2_processing') return 'border-amber-200 bg-amber-50 text-warn';
  if (phase === 'human_decision') return 'border-line bg-raised text-muted';
  return 'border-line bg-white text-muted';
}

const selectClass =
  'h-9 rounded-md border border-line bg-surface px-3 text-sm font-medium text-ink outline-none transition focus:border-accent';

const reviewFilterOrder: ApplicantFilter[] = [
  'ready_for_review',
  'stage1_not_progressed',
  'stage1_in_progress',
  'awaiting_stage2',
  'stage2_processing',
  'shortlisted',
  'technical_interview',
  'hr_round',
  'offer',
  'rejected',
  'selected',
];

type ReviewScope = 'needs_review' | 'in_progress' | 'decided' | 'all';

const reviewScopes: Array<{ value: ReviewScope; label: string }> = [
  { value: 'needs_review', label: 'Review ready' },
  { value: 'in_progress', label: 'In pipeline' },
  { value: 'decided', label: 'Decisions' },
  { value: 'all', label: 'All' },
];

function applicantMatchesSearch(applicant: { name: string; email: string; status: string }, query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return true;
  return [applicant.name, applicant.email, applicant.status].join(' ').toLowerCase().includes(term);
}

function filterLabel(filter: ApplicantFilter) {
  return applicantFilterOptions.find((option) => option.value === filter)?.label ?? filter;
}

function applicantMatchesScope(
  applicant: { status: string; stage1Score?: number | null },
  scope: ReviewScope,
  matchThreshold?: number | null,
) {
  if (scope === 'all') return true;
  const phase = getApplicantWorkflowPhase(applicant.status, applicant.stage1Score, matchThreshold);
  if (scope === 'needs_review') return phase === 'ready_for_review';
  if (scope === 'in_progress') {
    return (
      phase === 'stage1_in_progress' ||
      phase === 'stage1_not_progressed' ||
      phase === 'awaiting_stage2' ||
      phase === 'stage2_processing'
    );
  }
  return phase === 'human_decision';
}

function applicantMatchesDetailedStage(
  applicant: JobApplicant,
  filter: ApplicantFilter,
  matchThreshold?: number | null,
) {
  if (filter === 'all') return true;
  return filterAndSortApplicants([applicant], {
    filter,
    sort: 'applied_desc',
    matchThreshold,
  }).length > 0;
}

export function JobDetailPage() {
  const { jobId } = useParams();
  const jobQuery = useJob(jobId);
  const applicantsQuery = useJobApplicants(jobId);
  const closeJobMutation = useCloseJob(jobId);
  const [copied, setCopied] = useState<'link' | 'jd' | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [reviewScope, setReviewScope] = useState<ReviewScope>('all');
  const [stageFilter, setStageFilter] = useState<ApplicantFilter>('all');
  const [showStageFilters, setShowStageFilters] = useState(false);
  const [applicantSort, setApplicantSort] = useState<ApplicantSort>('applied_desc');
  const [searchQuery, setSearchQuery] = useState('');

  const applyLink = useMemo(() => {
    if (!jobId) return '';
    if (typeof window === 'undefined') return `/apply/${jobId}`;
    return `${window.location.origin}/apply/${jobId}`;
  }, [jobId]);

  const jdSummary = useMemo(() => {
    const job = jobQuery.data;
    if (!job) return '';
    const parts = [
      job.title,
      job.department ? `Department: ${job.department}` : null,
      job.workType ? `Work type: ${job.workType}` : null,
      job.employmentType ? `Employment: ${job.employmentType}` : null,
      job.description,
      job.requirements ? `Requirements: ${job.requirements}` : null,
      job.coreSkills.length ? `Core skills: ${job.coreSkills.join(', ')}` : null,
    ].filter(Boolean);
    return parts.join('\n\n');
  }, [jobQuery.data]);

  const visibleApplicants = useMemo(
    () => {
      const sorted = filterAndSortApplicants(
        (applicantsQuery.data ?? []).filter(
          (applicant) =>
            applicantMatchesScope(applicant, reviewScope, jobQuery.data?.matchThreshold) &&
            applicantMatchesDetailedStage(applicant, stageFilter, jobQuery.data?.matchThreshold),
        ),
        {
          filter: 'all',
          sort: applicantSort,
          matchThreshold: jobQuery.data?.matchThreshold,
        },
      );
      return sorted.filter((applicant) => applicantMatchesSearch(applicant, searchQuery));
    },
    [applicantSort, applicantsQuery.data, jobQuery.data?.matchThreshold, reviewScope, searchQuery, stageFilter],
  );

  const totalApplicants = applicantsQuery.data ?? [];
  const reviewReadyCount = filterAndSortApplicants(totalApplicants, {
    filter: 'ready_for_review',
    sort: 'applied_desc',
    matchThreshold: jobQuery.data?.matchThreshold,
  }).length;
  const stage1StoppedCount = filterAndSortApplicants(totalApplicants, {
    filter: 'stage1_not_progressed',
    sort: 'applied_desc',
    matchThreshold: jobQuery.data?.matchThreshold,
  }).length;
  const inProgressCount = totalApplicants.filter((applicant) =>
    applicantMatchesScope(applicant, 'in_progress', jobQuery.data?.matchThreshold),
  ).length;
  const decidedCount = totalApplicants.filter((applicant) =>
    applicantMatchesScope(applicant, 'decided', jobQuery.data?.matchThreshold),
  ).length;
  const scopeCounts: Record<ReviewScope, number> = {
    needs_review: reviewReadyCount,
    in_progress: inProgressCount,
    decided: decidedCount,
    all: totalApplicants.length,
  };

  if (!jobId) return <Navigate to="/jobs" replace />;

  async function copyText(value: string, target: 'link' | 'jd') {
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(target);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      window.prompt('Copy text', value);
    }
  }

  function closeCurrentJob() {
    closeJobMutation.mutate(undefined, {
      onSuccess: () => setConfirmClose(false),
    });
  }

  return (
    <section>
      {jobQuery.isLoading ? <LoadingBlock label="Loading job" /> : null}
      {jobQuery.isError ? <ErrorBlock message={jobQuery.error.message} onRetry={() => void jobQuery.refetch()} /> : null}
      {jobQuery.data ? (
        <>
          <div className="mb-5 overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(135deg,#ffffff_0%,#fff7ed_50%,#eff6ff_100%)] shadow-[0_24px_70px_-52px_rgba(15,23,42,0.75)]">
            <div className="grid gap-5 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <Link className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/75 px-3 py-1.5 text-xs font-semibold text-muted transition hover:text-ink" to="/jobs">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Jobs
                  </Link>
                  <StatusChip value={jobQuery.data.status} />
                  <span className="rounded-full border border-accent-line bg-white/75 px-3 py-1.5 text-xs font-bold text-accent-hover">
                    Threshold {formatScore(jobQuery.data.matchThreshold)}
                  </span>
                </div>
                <h1 className="mt-4 max-w-4xl text-2xl font-bold tracking-tight text-ink">{jobQuery.data.title}</h1>
                <p className="mt-2 max-w-4xl text-sm leading-6 text-muted">{jobQuery.data.description || 'No description provided.'}</p>
              </div>
              <div className="space-y-3">
                <dl className="grid min-w-[320px] grid-cols-2 gap-2 text-sm">
                  {[
                    ['Applied', jobQuery.data.appliedCount],
                    ['Stage 1 stopped', stage1StoppedCount],
                    ['Ready review', reviewReadyCount],
                    ['Decided', decidedCount],
                  ].map(([label, value]) => (
                    <div className="rounded-md border border-line bg-white/78 px-3 py-2.5" key={label}>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
                      <dd className="mt-1 font-bold text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button icon={copied === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => void copyText(applyLink, 'link')}>
                    {copied === 'link' ? 'Link copied' : 'Copy link'}
                  </Button>
                  <Button icon={copied === 'jd' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => void copyText(jdSummary, 'jd')}>
                    {copied === 'jd' ? 'JD copied' : 'Copy JD'}
                  </Button>
                  {jobQuery.data.status !== 'closed' ? (
                    <a href={applyLink} rel="noreferrer" target="_blank">
                      <Button icon={<ExternalLink className="h-4 w-4" />} variant="primary">
                        Open apply
                      </Button>
                    </a>
                  ) : null}
                  <Button
                    disabled={jobQuery.data.status === 'closed'}
                    icon={<ArchiveX className="h-4 w-4" />}
                    onClick={() => setConfirmClose(true)}
                    variant="danger"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>

            {confirmClose ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-red-100 bg-red-50 px-5 py-3 text-sm">
                <div className="flex items-start gap-2 text-red-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4" />
                  <div>
                    <p className="font-semibold">Close this job?</p>
                    <p className="text-red-800">The role leaves active job lists. Existing applicants and reports stay available.</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button disabled={closeJobMutation.isPending} onClick={() => setConfirmClose(false)}>
                    Cancel
                  </Button>
                  <Button disabled={closeJobMutation.isPending} onClick={closeCurrentJob} variant="danger">
                    {closeJobMutation.isPending ? 'Closing...' : 'Confirm close'}
                  </Button>
                </div>
              </div>
            ) : null}
            {closeJobMutation.isError ? (
              <p className="border-t border-line px-5 py-3 text-sm text-bad">{closeJobMutation.error.message}</p>
            ) : null}
          </div>

          <section className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-[0_18px_50px_-46px_rgba(15,23,42,0.75)]">
            <div className="border-b border-line bg-raised/55 px-4 py-4">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Applicants</h2>
                  <p className="mt-1 text-sm text-muted">
                    {visibleApplicants.length} shown from {applicantsQuery.data?.length ?? 0} total. Refreshes every 30 seconds while open.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative min-w-[280px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      className="h-9 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm outline-none transition placeholder:text-muted focus:border-accent"
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search candidate or email"
                      value={searchQuery}
                    />
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="sr-only">Sort</span>
                    <select
                      className={selectClass}
                      onChange={(event) => setApplicantSort(event.target.value as ApplicantSort)}
                      value={applicantSort}
                    >
                      {applicantSortOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                  <Button
                    icon={<SlidersHorizontal className="h-4 w-4" />}
                    onClick={() => setShowStageFilters((value) => !value)}
                    variant={showStageFilters || stageFilter !== 'all' ? 'primary' : 'secondary'}
                  >
                    {stageFilter === 'all' ? 'Filters' : filterLabel(stageFilter)}
                  </Button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {reviewScopes.map((scope) => (
                  <button
                    className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition ${
                      reviewScope === scope.value
                        ? 'border-accent bg-accent text-accent-ink shadow-sm'
                        : 'border-line bg-surface text-muted hover:border-accent-line hover:bg-accent-soft hover:text-ink'
                    }`}
                    key={scope.value}
                    onClick={() => {
                      setReviewScope(scope.value);
                      setStageFilter('all');
                    }}
                    type="button"
                  >
                    <span>{scope.label}</span>
                    <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs ${
                      reviewScope === scope.value ? 'bg-white/20 text-white' : 'bg-raised text-muted'
                    }`}>
                      {scopeCounts[scope.value]}
                    </span>
                  </button>
                ))}
              </div>
              {showStageFilters ? (
                <div className="mt-3 rounded-lg border border-line bg-surface p-3">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Detailed stage filters</p>
                      <p className="mt-0.5 text-xs text-muted">Use when you need one exact workflow state.</p>
                    </div>
                    <button
                      className="text-xs font-semibold text-accent-hover transition hover:text-accent"
                      onClick={() => setStageFilter('all')}
                      type="button"
                    >
                      Clear stage
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {reviewFilterOrder.map((filter) => (
                      <button
                        className={`rounded-md border px-3 py-2 text-left text-xs font-semibold transition ${
                          stageFilter === filter
                            ? 'border-ink bg-ink text-white'
                            : 'border-line bg-raised text-muted hover:border-accent-line hover:bg-accent-soft hover:text-ink'
                        }`}
                        key={filter}
                        onClick={() => setStageFilter(filter)}
                        type="button"
                      >
                        {filterLabel(filter)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="p-4">
              {applicantsQuery.isLoading ? <LoadingBlock label="Loading applicants" /> : null}
              {applicantsQuery.isError ? <ErrorBlock message={applicantsQuery.error.message} onRetry={() => void applicantsQuery.refetch()} /> : null}
              {applicantsQuery.data && applicantsQuery.data.length === 0 ? (
                <EmptyBlock title="No applicants yet" detail="Applications for this role will appear here as candidates submit." />
              ) : null}
              {applicantsQuery.data && applicantsQuery.data.length > 0 && visibleApplicants.length === 0 ? (
                <EmptyBlock title="No applicants match this view" detail="Change the filter, search, or sorting controls to review the full applicant list." />
              ) : null}
              {visibleApplicants.length > 0 ? (
                <div className="overflow-x-auto rounded-md border border-line bg-surface">
                  <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                    <thead className="sticky top-0 bg-raised text-xs font-semibold uppercase tracking-wide text-muted">
                      <tr>
                        <th className="px-4 py-3">Candidate</th>
                        <th className="px-4 py-3">Workflow</th>
                        <th className="px-4 py-3">Stage 1</th>
                        <th className="px-4 py-3">Overall</th>
                        <th className="px-4 py-3">Applied</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {visibleApplicants.map((applicant) => {
                        const phase = getApplicantWorkflowPhase(
                          applicant.status,
                          applicant.stage1Score,
                          jobQuery.data?.matchThreshold,
                        );
                        const workflow = describeWorkflow(
                          applicant.status,
                          applicant.stage1Score,
                          jobQuery.data?.matchThreshold,
                        );
                        return (
                          <tr className={`${phase === 'ready_for_review' ? 'bg-emerald-50/45' : 'hover:bg-accent-soft'}`} key={applicant.applicationId}>
                            <td className="px-4 py-4">
                              <div className="font-semibold text-ink">{applicant.name}</div>
                              <div className="mt-1 text-xs text-muted">{applicant.email}</div>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex flex-col gap-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusChip value={applicant.status} />
                                  <span className={`inline-flex rounded-sm border px-2 py-1 text-xs font-medium ${stageOutcomeClass(phase)}`}>
                                    {workflow.label}
                                  </span>
                                </div>
                                <p className="max-w-md text-xs text-muted">{workflow.detail}</p>
                              </div>
                            </td>
                            <td className="px-4 py-4 font-semibold tabular-nums">{formatScore(applicant.stage1Score)}</td>
                            <td className="px-4 py-4 font-semibold tabular-nums">{formatScore(applicant.overallScore)}</td>
                            <td className="px-4 py-4 text-muted">{formatDate(applicant.appliedAt)}</td>
                            <td className="px-4 py-4 text-right">
                              <Link to={`/jobs/${jobId}/candidates/${applicant.applicationId}`}>
                                <Button icon={<UserRoundCheck className="h-4 w-4" />} variant={phase === 'ready_for_review' ? 'primary' : 'secondary'}>
                                  Review
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </section>
        </>
      ) : null}
    </section>
  );
}
