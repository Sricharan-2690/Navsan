import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useJobs } from '@/features/jobs/hooks/useJobs';
import { useRolePins } from '@/features/jobs/hooks/useRolePins';
import { useQueueCandidates } from '@/features/queue/hooks/useQueueCandidates';
import { RoleTile } from '@/features/jobs/components/RoleTile';
import { RoleListRow } from '@/features/jobs/components/RoleListRow';
import {
  RolesToolbar,
  type RolesView,
  type StatusCounts,
} from '@/features/jobs/components/RolesToolbar';
import { ErrorBlock, LoadingBlock } from '@/shared/ui/StateBlock';
import type { JobStatus } from '@/shared/types/domain';

const VIEW_KEY = 'tb.rolesView';

function readView(): RolesView {
  if (typeof window === 'undefined') return 'tile';
  return window.localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'tile';
}

export function JobsPage() {
  const { data: jobs, isLoading, isError, error, refetch } = useJobs();
  const { isPinned, toggle } = useRolePins();
  const queue = useQueueCandidates();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<JobStatus | 'all'>('all');
  const [department, setDepartment] = useState<string | 'all'>('all');
  const [view, setView] = useState<RolesView>(() => readView());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  const readyByJob = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of queue.advance) map.set(c.jobId, (map.get(c.jobId) ?? 0) + 1);
    return map;
  }, [queue.advance]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const job of jobs ?? []) {
      if (job.department) set.add(job.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const filtered = useMemo(() => {
    const list = jobs ?? [];
    const term = search.trim().toLowerCase();
    return list.filter((job) => {
      if (status !== 'all' && job.status !== status) return false;
      if (department !== 'all' && job.department !== department) return false;
      if (!term) return true;
      const haystack = `${job.title} ${job.department} ${job.location ?? ''}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [jobs, search, status, department]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      const ap = isPinned(a.id) ? 0 : 1;
      const bp = isPinned(b.id) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      const ar = readyByJob.get(a.id) ?? 0;
      const br = readyByJob.get(b.id) ?? 0;
      if (ar !== br) return br - ar;
      return a.title.localeCompare(b.title);
    });
    return list;
  }, [filtered, isPinned, readyByJob]);

  const statusCounts = useMemo<StatusCounts>(() => {
    const list = jobs ?? [];
    return {
      all: list.length,
      open: list.filter((j) => j.status === 'open').length,
      draft: list.filter((j) => j.status === 'draft').length,
      paused: list.filter((j) => j.status === 'paused').length,
      closed: list.filter((j) => j.status === 'closed').length,
    };
  }, [jobs]);

  const totalReady = queue.advance.length;

  if (isLoading) return <LoadingBlock label="Loading roles" />;
  if (isError) return <ErrorBlock message={error?.message ?? 'Could not load roles'} onRetry={() => void refetch()} />;

  return (
    <div className="px-10 py-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[13px] font-medium text-muted">All open roles</div>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-tight text-ink">
            {sorted.length} {sorted.length === 1 ? 'role' : 'roles'},{' '}
            <span className={totalReady > 0 ? 'text-good-700' : 'text-ink'}>
              {totalReady} {totalReady === 1 ? 'candidate' : 'candidates'} ready
            </span>
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            Pin the ones you're driving — they show in your sidebar.
          </p>
        </div>
        <Link
          to="/jobs/create"
          className="tb-focus inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          New role
        </Link>
      </header>

      <div className="mb-6">
        <RolesToolbar
          search={search}
          setSearch={setSearch}
          status={status}
          setStatus={setStatus}
          view={view}
          setView={setView}
          counts={statusCounts}
          departments={departments}
          department={department}
          setDepartment={setDepartment}
        />
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-12 text-center">
          <div className="text-base font-medium text-ink">No roles match these filters.</div>
          <div className="mt-1 text-sm text-muted">Clear the search or change the status filter to see more.</div>
        </div>
      ) : view === 'tile' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {sorted.map((job) => (
            <RoleTile
              key={job.id}
              job={job}
              pinned={isPinned(job.id)}
              readyCount={readyByJob.get(job.id) ?? 0}
              onTogglePin={() => toggle(job.id)}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sorted.map((job) => (
            <RoleListRow
              key={job.id}
              job={job}
              pinned={isPinned(job.id)}
              readyCount={readyByJob.get(job.id) ?? 0}
              onTogglePin={() => toggle(job.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
