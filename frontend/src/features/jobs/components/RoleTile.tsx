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

function relativeTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 0) return '';
  if (days === 0) return 'today';
  if (days === 1) return '1d ago';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months === 1) return '1mo ago';
  return `${months}mo ago`;
}

export const RoleTile = memo(function RoleTile({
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
  const meta = [job.department, job.location, job.workType].filter(Boolean).join(' · ');
  const posted = relativeTime(job.createdAt ?? job.openingDate);
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="group relative flex flex-col rounded-md border border-line bg-surface p-5 shadow-sm transition hover:border-line hover:shadow-md"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <Pill tone={statusTone(job.status)}>{job.status}</Pill>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTogglePin();
            }}
            aria-label={pinned ? 'Unpin role' : 'Pin role'}
            className={cn(
              'tb-focus rounded p-1 transition',
              pinned ? 'text-warn' : 'text-muted-2 opacity-0 group-hover:opacity-100 hover:text-muted',
            )}
          >
            <Star className="h-4 w-4" fill={pinned ? 'currentColor' : 'none'} />
          </button>
          <JobActionsMenu job={job} placement="tile" />
        </div>
      </div>

      <h3 className="text-[16px] font-semibold leading-snug tracking-tight text-ink">{job.title}</h3>
      {meta && <div className="mt-1 text-[13px] text-muted">{meta}</div>}

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
        <Stat value={job.appliedCount} label="Applied" />
        <Stat value={job.evaluatedCount} label="Evaluated" />
        <Stat value={readyCount} label="Ready" tone={readyCount > 0 ? 'good' : 'muted'} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-[12px]">
        <span className="text-muted">{posted || job.department || ''}</span>
        {readyCount > 0 ? (
          <span className="font-medium text-good-700">review {readyCount} →</span>
        ) : (
          <span className="text-muted-2">no candidates ready yet</span>
        )}
      </div>
    </Link>
  );
});

function Stat({ value, label, tone = 'muted' }: { value: number; label: string; tone?: 'good' | 'muted' }) {
  return (
    <div>
      <div
        className={cn(
          'font-mono text-lg font-semibold tracking-tight',
          tone === 'good' ? 'text-good-700' : 'text-ink',
        )}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[11px] uppercase tracking-wider text-muted-2">{label}</div>
    </div>
  );
}
