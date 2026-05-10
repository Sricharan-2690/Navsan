import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { JobActionsMenu } from '@/features/jobs/components/JobActionsMenu';
import { Pill } from '@/shared/ui/Pill';
import { cn } from '@/shared/ui/cn';
import type { Job } from '@/shared/types/domain';

function statusTone(status: Job['status']) {
  if (status === 'open') return 'good' as const;
  if (status === 'paused' || status === 'draft') return 'warn' as const;
  return 'neutral' as const;
}

export const RoleListRow = memo(function RoleListRow({
  job,
  pinned,
  readyCount,
  onTogglePin,
}: {
  job: Job;
  pinned: boolean;
  readyCount: number;
  onTogglePin: () => void;
}) {
  const meta = [job.department, job.location].filter(Boolean).join(' · ');
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="group grid grid-cols-[24px_minmax(0,2fr)_minmax(0,1fr)_repeat(3,72px)_88px_32px] items-center gap-3 rounded-md border border-line bg-surface px-4 py-3 shadow-sm transition hover:bg-surface-2 hover:shadow-md"
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onTogglePin();
        }}
        aria-label={pinned ? 'Unpin role' : 'Pin role'}
        className={cn(
          'tb-focus rounded p-0.5 transition',
          pinned ? 'text-warn' : 'text-muted-2 opacity-0 group-hover:opacity-100 hover:text-muted',
        )}
      >
        <Star className="h-3.5 w-3.5" fill={pinned ? 'currentColor' : 'none'} />
      </button>
      <div className="min-w-0">
        <div className="truncate text-[14px] font-semibold tracking-tight text-ink">{job.title}</div>
        {meta && <div className="truncate text-[12px] text-muted">{meta}</div>}
      </div>
      <div className="flex justify-start">
        <Pill tone={statusTone(job.status)}>{job.status}</Pill>
      </div>
      <div className="text-right">
        <div className="font-mono text-[13px] font-semibold text-ink">{job.appliedCount}</div>
        <div className="text-[10px] uppercase tracking-wider text-muted-2">Applied</div>
      </div>
      <div className="text-right">
        <div className="font-mono text-[13px] font-semibold text-ink">{job.evaluatedCount}</div>
        <div className="text-[10px] uppercase tracking-wider text-muted-2">Evaluated</div>
      </div>
      <div className="text-right">
        <div className={cn('font-mono text-[13px] font-semibold', readyCount > 0 ? 'text-good-700' : 'text-ink')}>
          {readyCount}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-muted-2">Ready</div>
      </div>
      <div className="text-right text-[12px]">
        {readyCount > 0 ? (
          <span className="font-medium text-good-700">review {readyCount} →</span>
        ) : (
          <span className="text-muted-2">{job.workType ?? ''}</span>
        )}
      </div>
      <div className="flex justify-end">
        <JobActionsMenu job={job} placement="tile" />
      </div>
    </Link>
  );
});
