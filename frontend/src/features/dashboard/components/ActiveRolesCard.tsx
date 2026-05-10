import { Link } from 'react-router-dom';
import { Briefcase, MapPin } from 'lucide-react';
import { Pill } from '@/shared/ui/Pill';
import { cn } from '@/shared/ui/cn';
import type { DashboardMetrics } from '@/features/dashboard/hooks/useDashboardMetrics';
import type { Job } from '@/shared/types/domain';

const TOP_N = 5;

function workTypePill(job: Job) {
  const wt = job.workType?.trim();
  if (!wt) return null;
  return (
    <Pill tone="neutral" className="flex-shrink-0">
      {wt}
    </Pill>
  );
}

function RoleRow({ job, readyCount }: { job: Job; readyCount: number }) {
  const subline = [job.department, job.location].filter(Boolean).join(' · ');

  return (
    <Link
      to={`/jobs/${job.id}`}
      className={cn(
        'tb-focus group flex items-center gap-3 border-b border-line px-5 py-3',
        'transition hover:bg-surface-2 last:border-b-0',
      )}
    >
      <span className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent-700">
        <Briefcase className="h-4 w-4" aria-hidden />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[14px] font-medium text-ink">{job.title}</span>
          {workTypePill(job)}
        </div>
        {subline && (
          <div className="flex min-w-0 items-center gap-1 text-[12px] text-muted">
            <MapPin className="h-3 w-3 flex-shrink-0 text-muted-2" aria-hidden />
            <span className="truncate">{subline}</span>
          </div>
        )}
      </div>

      <div className="flex flex-shrink-0 items-baseline gap-1 font-mono text-[13px]">
        {readyCount > 0 ? (
          <>
            <span className="font-semibold text-good-700">{readyCount}</span>
            <span className="text-[11px] text-muted">ready</span>
          </>
        ) : (
          <span className="text-[11px] text-muted-2">no signal</span>
        )}
      </div>
    </Link>
  );
}

export function ActiveRolesCard({ metrics }: { metrics: DashboardMetrics }) {
  const { jobsRanked, readyByJob, openRolesCount } = metrics;
  const top = jobsRanked.slice(0, TOP_N);
  const hasRoles = top.length > 0;

  return (
    <section className="flex h-full flex-col overflow-hidden rounded-md border border-line bg-surface shadow-card">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold tracking-tight text-ink">Active roles</h2>
          <p className="text-[12px] text-muted">
            {openRolesCount} {openRolesCount === 1 ? 'role' : 'roles'} open
          </p>
        </div>
        <Link
          to="/jobs"
          className="tb-focus flex-shrink-0 text-[12px] font-medium text-accent-hover hover:text-accent-700"
        >
          View all →
        </Link>
      </header>

      {hasRoles ? (
        <div className="flex flex-1 flex-col">
          {top.map((job) => (
            <RoleRow key={job.id} job={job} readyCount={readyByJob.get(job.id) ?? 0} />
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <p className="text-[14px] font-medium text-ink">No open roles yet</p>
          <p className="mt-1 text-[12.5px] text-muted">Create your first role to start receiving candidates.</p>
          <Link
            to="/jobs/create"
            className="tb-focus mt-3 inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent px-3 py-1.5 text-[12.5px] font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover"
          >
            New role →
          </Link>
        </div>
      )}
    </section>
  );
}
