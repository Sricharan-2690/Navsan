import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Search, Star } from 'lucide-react';
import { useJob, useJobApplicants } from '@/features/jobs/hooks/useJobs';
import { useRolePins } from '@/features/jobs/hooks/useRolePins';
import { JobActionsMenu } from '@/features/jobs/components/JobActionsMenu';
import { CandidateQueueRow } from '@/features/queue/components/CandidateQueueRow';
import { QueueBucket } from '@/features/queue/components/QueueBucket';
import { bucketFor } from '@/features/queue/utils/bucketFor';
import type { QueueCandidate } from '@/features/queue/hooks/useQueueCandidates';
import { Pill } from '@/shared/ui/Pill';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import { cn } from '@/shared/ui/cn';
import { getApplicantWorkflowPhase } from '@/shared/lib/workflow';
import type { Job } from '@/shared/types/domain';

type SortKey = 'score-desc' | 'score-asc' | 'applied-desc' | 'applied-asc' | 'name-asc';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'score-desc', label: 'Score (high → low)' },
  { value: 'score-asc', label: 'Score (low → high)' },
  { value: 'applied-desc', label: 'Applied (newest)' },
  { value: 'applied-asc', label: 'Applied (oldest)' },
  { value: 'name-asc', label: 'Name (A → Z)' },
];

function statusTone(status: Job['status']) {
  if (status === 'open') return 'good' as const;
  if (status === 'paused' || status === 'draft') return 'warn' as const;
  return 'neutral' as const;
}

function sortCandidates(list: QueueCandidate[], sort: SortKey): QueueCandidate[] {
  const copy = [...list];
  copy.sort((a, b) => {
    if (sort === 'score-desc') return (b.overallScore ?? 0) - (a.overallScore ?? 0);
    if (sort === 'score-asc') return (a.overallScore ?? 0) - (b.overallScore ?? 0);
    if (sort === 'applied-desc') {
      const at = a.appliedAt ? new Date(a.appliedAt).getTime() : 0;
      const bt = b.appliedAt ? new Date(b.appliedAt).getTime() : 0;
      return bt - at;
    }
    if (sort === 'applied-asc') {
      const at = a.appliedAt ? new Date(a.appliedAt).getTime() : 0;
      const bt = b.appliedAt ? new Date(b.appliedAt).getTime() : 0;
      return at - bt;
    }
    return a.name.localeCompare(b.name);
  });
  return copy;
}

export function JobDetailPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const jobQuery = useJob(jobId);
  const applicantsQuery = useJobApplicants(jobId);
  const { isPinned, toggle } = useRolePins();
  const [candidateSearch, setCandidateSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('score-desc');

  const buckets = useMemo(() => {
    const advance: QueueCandidate[] = [];
    const borderline: QueueCandidate[] = [];
    const reject: QueueCandidate[] = [];
    const list = applicantsQuery.data ?? [];
    const jobTitle = jobQuery.data?.title ?? '';
    const term = candidateSearch.trim().toLowerCase();
    for (const applicant of list) {
      const bucket = bucketFor(applicant);
      if (!bucket) continue;
      if (term) {
        const haystack = `${applicant.name} ${applicant.email}`.toLowerCase();
        if (!haystack.includes(term)) continue;
      }
      const enriched: QueueCandidate = { ...applicant, jobTitle, bucket };
      if (bucket === 'advance') advance.push(enriched);
      else if (bucket === 'borderline') borderline.push(enriched);
      else reject.push(enriched);
    }
    return {
      advance: sortCandidates(advance, sort),
      borderline: sortCandidates(borderline, sort),
      reject: sortCandidates(reject, sort),
    };
  }, [applicantsQuery.data, jobQuery.data?.title, candidateSearch, sort]);

  if (!jobId) return <Navigate to="/jobs" replace />;
  if (jobQuery.isLoading) return <LoadingBlock label="Loading role" />;
  if (jobQuery.isError)
    return <ErrorBlock message={jobQuery.error.message} onRetry={() => void jobQuery.refetch()} />;
  if (!jobQuery.data) return null;

  const job = jobQuery.data;
  const pinned = isPinned(job.id);
  const meta = [job.department, job.location, job.workType, job.employmentType].filter(Boolean).join(' · ');
  const inProgress = (applicantsQuery.data ?? []).filter((a) => {
    const phase = getApplicantWorkflowPhase(a.status, a.stage1Score, job.matchThreshold);
    return phase === 'stage1_in_progress' || phase === 'awaiting_stage2' || phase === 'stage2_processing';
  }).length;

  return (
    <div className="max-w-5xl px-10 py-8">
      <div className="mb-5">
        <Link
          to="/jobs"
          className="tb-focus inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All roles
        </Link>
      </div>

      <header className="mb-8">
        <div className="mb-3 flex items-center gap-3">
          <Pill tone={statusTone(job.status)}>{job.status}</Pill>
          <button
            type="button"
            onClick={() => toggle(job.id)}
            className={cn(
              'tb-focus inline-flex items-center gap-1.5 rounded p-1 text-[13px] transition',
              pinned ? 'text-warn-700' : 'text-muted-2 hover:text-muted',
            )}
            aria-label={pinned ? 'Unpin role' : 'Pin role'}
          >
            <Star className="h-3.5 w-3.5" fill={pinned ? 'currentColor' : 'none'} />
            {pinned ? 'Pinned' : 'Pin'}
          </button>
          <div className="ml-auto">
            <JobActionsMenu job={job} placement="detail" onClosed={() => navigate('/jobs')} />
          </div>
        </div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink">{job.title}</h1>
        {meta && <div className="mt-2 text-[13.5px] text-muted">{meta}</div>}

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
          <KPI label="Applied" value={job.appliedCount} />
          <KPI label="Evaluated" value={job.evaluatedCount} />
          <KPI label="Ready to advance" value={buckets.advance.length} />
          <KPI label="Still processing" value={inProgress} />
        </dl>
      </header>

      {applicantsQuery.isLoading && <LoadingBlock label="Loading candidates" />}
      {applicantsQuery.isError && (
        <ErrorBlock
          message={applicantsQuery.error.message}
          onRetry={() => void applicantsQuery.refetch()}
        />
      )}

      {!applicantsQuery.isLoading && !applicantsQuery.isError && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-2" aria-hidden />
              <input
                type="text"
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Search candidates by name or email"
                className="tb-focus h-9 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none placeholder:text-muted"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort candidates"
              className="tb-focus h-9 rounded-md border border-line bg-surface px-3 text-sm text-ink outline-none"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <QueueBucket
            title="Ready to advance"
            tone="good"
            count={buckets.advance.length}
            subtitle="High-confidence yes."
          >
            {buckets.advance.map((c) => (
              <CandidateQueueRow key={c.applicationId} candidate={c} showRoleChip={false} />
            ))}
            {buckets.advance.length === 0 && (
              <div className="rounded-md bg-surface-2 px-4 py-6 text-center text-[13px] text-muted">
                No candidates ready to advance.
              </div>
            )}
          </QueueBucket>

          <QueueBucket
            title="Borderline"
            tone="warn"
            count={buckets.borderline.length}
            subtitle="Strong on paper, AI flagged something specific."
          >
            {buckets.borderline.map((c) => (
              <CandidateQueueRow key={c.applicationId} candidate={c} showRoleChip={false} />
            ))}
            {buckets.borderline.length === 0 && (
              <div className="rounded-md bg-surface-2 px-4 py-6 text-center text-[13px] text-muted">
                No borderline candidates.
              </div>
            )}
          </QueueBucket>

          <QueueBucket
            title="Filtered out"
            tone="neutral"
            count={buckets.reject.length}
            subtitle="Below the threshold. Review or override."
            collapsible
            defaultOpen={false}
          >
            {buckets.reject.map((c) => (
              <CandidateQueueRow key={c.applicationId} candidate={c} showRoleChip={false} />
            ))}
          </QueueBucket>
        </>
      )}
    </div>
  );
}

function KPI({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-2">{label}</dt>
      <dd className="mt-1 font-mono text-2xl font-semibold tracking-tight text-ink">{value}</dd>
    </div>
  );
}
