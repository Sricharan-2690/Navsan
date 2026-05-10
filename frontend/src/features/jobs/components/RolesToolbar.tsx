import { LayoutGrid, List, Search } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import type { JobStatus } from '@/shared/types/domain';

const STATUSES: { value: JobStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'draft', label: 'Draft' },
  { value: 'paused', label: 'Paused' },
  { value: 'closed', label: 'Closed' },
];

export type RolesView = 'tile' | 'list';

export type StatusCounts = Record<JobStatus | 'all', number>;

export function RolesToolbar({
  search,
  setSearch,
  status,
  setStatus,
  view,
  setView,
  counts,
  departments,
  department,
  setDepartment,
}: {
  search: string;
  setSearch: (s: string) => void;
  status: JobStatus | 'all';
  setStatus: (s: JobStatus | 'all') => void;
  view: RolesView;
  setView: (v: RolesView) => void;
  counts?: StatusCounts;
  departments: string[];
  department: string | 'all';
  setDepartment: (d: string | 'all') => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[240px]">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-2" aria-hidden />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search roles by title or department"
          className="tb-focus h-9 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none placeholder:text-muted"
        />
      </div>
      <div className="flex gap-1 rounded-md border border-line bg-surface-2 p-0.5">
        {STATUSES.map((s) => {
          const count = counts ? counts[s.value] : undefined;
          return (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatus(s.value)}
              className={cn(
                'tb-focus inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12.5px] font-medium transition',
                status === s.value ? 'bg-surface text-ink shadow-sm' : 'bg-transparent text-muted hover:text-ink',
              )}
            >
              <span>{s.label}</span>
              {typeof count === 'number' && count > 0 && (
                <span
                  className={cn(
                    'font-mono text-[10.5px]',
                    status === s.value ? 'text-muted' : 'text-muted-2',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <select
        value={department}
        onChange={(e) => setDepartment(e.target.value)}
        aria-label="Filter by department"
        className="tb-focus h-9 rounded-md border border-line bg-surface px-3 text-[13px] text-ink outline-none"
      >
        <option value="all">All departments</option>
        {departments.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <div className="flex gap-0.5 rounded-md border border-line bg-surface-2 p-0.5">
        <button
          type="button"
          onClick={() => setView('tile')}
          aria-label="Tile view"
          aria-pressed={view === 'tile'}
          className={cn(
            'tb-focus inline-flex h-7 w-7 items-center justify-center rounded transition',
            view === 'tile' ? 'bg-surface text-ink shadow-sm' : 'bg-transparent text-muted hover:text-ink',
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setView('list')}
          aria-label="List view"
          aria-pressed={view === 'list'}
          className={cn(
            'tb-focus inline-flex h-7 w-7 items-center justify-center rounded transition',
            view === 'list' ? 'bg-surface text-ink shadow-sm' : 'bg-transparent text-muted hover:text-ink',
          )}
        >
          <List className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
