import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  MapPin,
  Briefcase,
  X,
  Inbox,
  Users,
  Sparkles,
  FileText,
  LayoutGrid,
  List,
} from 'lucide-react';
import { useJobsQuery } from '@/modules/jobs/hooks/useJobsQuery';
import { JobCard } from '@/modules/jobs/components/JobCard';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { QueryErrorState } from '@/shared/components/QueryErrorState';
import {
  FilterSelect,
  type FilterSelectOption,
} from '@/shared/ui/FilterSelect';
import { cn } from '@/shared/utils/cn';
import { useJobFiltersQuery } from '@/modules/jobs/hooks/useJobFiltersQuery';

type Tab = 'active' | 'drafts';
type ViewMode = 'grid' | 'list';

export function JobList() {
  useDocumentTitle('Job Postings · NAVSAN');

  // State
  const [tab, setTab] = useState<Tab>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [location, setLocation] = useState('');
  const [department, setDepartment] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // API Queries
  const { data: filterData } = useJobFiltersQuery();
  const { data, isLoading, isError, error, refetch } = useJobsQuery({
    location: location || undefined,
    department: department || undefined,
  });

  // Dynamic Options
  const LOCATION_OPTIONS: FilterSelectOption[] = useMemo(() => {
    const base = [{ value: '', label: 'All locations' }];
    if (!filterData?.locations) return base;
    return [
      ...base,
      ...filterData.locations
        .filter((l) => l && l.trim() !== '')
        .map((l) => ({ value: l, label: l })),
    ];
  }, [filterData]);

  const DEPARTMENT_OPTIONS: FilterSelectOption[] = useMemo(() => {
    const base = [{ value: '', label: 'All departments' }];
    if (!filterData?.departments) return base;
    return [
      ...base,
      ...filterData.departments
        .filter((d) => d && d.trim() !== '')
        .map((d) => ({ value: d, label: d })),
    ];
  }, [filterData]);

  const jobs = useMemo(() => {
    // 1. Get base data
    let filtered = data || [];

    // 2. Filter by status tab (closed/archived jobs are not listed)
    filtered = filtered.filter((j) => {
      if (tab === 'active') return j.status === 'open';
      return j.status === 'draft';
    });

    // 3. Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(j =>
        j.title.toLowerCase().includes(q) ||
        (j.descriptionPreview && j.descriptionPreview.toLowerCase().includes(q))
      );
    }

    // (Location and Department are now handled by server-side query)

    return filtered;
  }, [data, tab, searchQuery]);

  const hasActiveFilters = searchQuery.length > 0 || location !== '' || department !== '';
  const activeCount = (data || []).filter((item) => item.status === 'open').length;
  const draftCount = (data || []).filter((item) => item.status === 'draft').length;

  const clearFilters = () => {
    setSearchQuery('');
    setLocation('');
    setDepartment('');
  };

  const statCards = useMemo(
    () => [
      {
        id: 'active',
        label: 'Active roles',
        value: (data || []).filter((item) => item.status === 'open').length,
        icon: Briefcase,
        iconClassName: 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]',
      },
      {
        id: 'applicants',
        label: 'Applicants',
        value: (data || []).reduce(
          (acc, item) => acc + (item.appliedCount ?? item.candidateCount ?? 0),
          0,
        ),
        icon: Users,
        iconClassName: 'bg-[#0f172a] text-white dark:bg-white dark:text-[#0f172a]',
      },
      {
        id: 'strong',
        label: 'Strong Fits',
        value: (data || []).reduce((acc, item) => acc + (item.evaluatedCount ?? 0), 0),
        icon: Sparkles,
        iconClassName: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
      },
      {
        id: 'drafts',
        label: 'Drafts',
        value: (data || []).filter((item) => item.status === 'draft').length,
        icon: FileText,
        iconClassName: 'bg-slate-500/15 text-slate-700 dark:text-slate-200',
      },
    ],
    [data],
  );

  if (isError) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-6">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight text-foreground">
            Job Postings
          </h1>
          <p className="mt-2 text-base text-muted">
            Manage your active recruitment pipelines and intelligence insights.
          </p>
        </div>
        <QueryErrorState
          title="Unable to load jobs"
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <div>
      {/* Header section */}
      <div className="rounded-[24px] border border-[#f1dfcf] bg-gradient-to-r from-white via-white to-[#f8fafc] p-3 shadow-[var(--shadow-subtle)] dark:border-border dark:from-[#1d1a16] dark:via-[#1a1612] dark:to-[#1f1821] sm:p-4">
        <div className="grid gap-3 lg:grid-cols-[1.3fr,1fr]">
          <div className="rounded-2xl bg-white/82 p-5 ring-1 ring-white/70 dark:bg-white/5 dark:ring-white/10">
            <p className="inline-flex rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-primary)] ring-1 ring-[var(--color-primary)]/20 dark:bg-white/10">
              AI-assisted hiring
            </p>
            <h1 className="mt-3 text-[32px] font-bold leading-[1.1] tracking-tight text-foreground">
              Welcome, HR team.
              <br />
              <span className="text-[var(--color-primary)]">Hire smarter, with less effort.</span>
            </h1>
            <p className="mt-3 max-w-[640px] text-[15px] leading-relaxed text-muted">
              Sara helps you create JDs, shortlist top-fit applicants, and manage async interviews
              so you can focus on final decisions.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/jobs/create"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:bg-[var(--color-primary)]/90"
              >
                <Plus className="-ml-0.5 h-4 w-4" strokeWidth={2.5} />
                Create new job
              </Link>

            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {statCards.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#eadfd2] bg-white/88 p-4 shadow-[var(--shadow-subtle)] dark:border-border dark:bg-white/5"
                >
                  <div className="flex items-center justify-between">
                    <div className={cn('rounded-full p-1.5', item.iconClassName)}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                      {item.label}
                    </span>
                  </div>
                  <p className="mt-2 text-4xl font-bold leading-none text-foreground">{item.value}</p>
                  <p className="mt-1.5 text-sm font-medium text-muted">{item.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="glass-panel relative z-50 mt-4 flex flex-col gap-3 rounded-2xl border border-border/70 p-2.5 sm:flex-row sm:items-center !overflow-visible">
        <nav className="flex items-center gap-0.5 rounded-xl bg-white/60 p-1 dark:bg-white/5" aria-label="Tabs">
          {(
            [
              ['active', 'Active', activeCount],
              ['drafts', 'Drafts', draftCount],
            ] as const
          ).map(([id, label, count]) => {
            const selected = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
                  selected
                    ? 'bg-white text-foreground shadow-sm ring-1 ring-border/70 dark:bg-surface-elevated'
                    : 'text-muted hover:text-foreground',
                )}
              >
                {label}
                <span
                  className={cn(
                    'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold',
                    selected
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'bg-border/60 text-muted',
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="relative min-h-[2.5rem] min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex items-center pl-3.5">
            <Search className="h-4 w-4 text-muted" strokeWidth={2} />
          </div>
          <input
            type="text"
            className={cn(
              'h-full min-h-[2.5rem] w-full rounded-xl border border-border/70 bg-white/70 py-2 pl-10 pr-3.5 text-sm text-foreground shadow-sm dark:bg-white/5',
              'placeholder:text-muted/80',
              'outline-none ring-0 transition-[box-shadow,background-color] duration-200',
              'focus:border-border focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0',
              'hover:border-border hover:bg-white/80 dark:hover:bg-white/10',
            )}
            placeholder="Search jobs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
          <FilterSelect
            className="w-full sm:w-[150px]"
            aria-label="Filter by location"
            value={location}
            onChange={setLocation}
            options={LOCATION_OPTIONS}
            placeholder="All location"
            icon={<MapPin className="h-4 w-4" strokeWidth={2} />}
          />
          <FilterSelect
            className="w-full sm:w-[140px]"
            aria-label="Filter by teams"
            value={department}
            onChange={setDepartment}
            options={DEPARTMENT_OPTIONS}
            placeholder="All teams"
            icon={<Briefcase className="h-4 w-4" strokeWidth={2} />}
          />

          <div className="flex items-center gap-0.5 rounded-xl border border-border/70 bg-white/65 p-1 dark:bg-white/5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={cn(
                'rounded-lg p-2 transition-colors',
                viewMode === 'grid'
                  ? 'bg-white text-foreground shadow-sm dark:bg-surface-elevated'
                  : 'text-muted hover:text-foreground',
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={cn(
                'rounded-lg p-2 transition-colors',
                viewMode === 'list'
                  ? 'bg-white text-foreground shadow-sm dark:bg-surface-elevated'
                  : 'text-muted hover:text-foreground',
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className={cn(
              'inline-flex min-h-[2.75rem] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-muted transition-colors',
              'outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0',
              'hover:bg-muted-surface hover:text-foreground sm:ml-auto sm:w-auto sm:px-5',
            )}
          >
            <X className="h-4 w-4 shrink-0" strokeWidth={2} />
            Clear filters
          </button>
        )}
      </div>

      {isLoading && !data ? (
        <div className="mt-12 flex justify-center">
          <p className="text-sm font-medium text-muted animate-pulse">
            Loading jobs…
          </p>
        </div>
      ) : jobs.length > 0 ? (
        <>
          <p className="mt-5 text-sm font-semibold text-muted">
            {jobs.length} {jobs.length === 1 ? 'role' : 'roles'}
          </p>
          <ul
            className={cn(
              'mt-4',
              viewMode === 'grid'
                ? 'grid grid-cols-1 items-start gap-6 md:grid-cols-2 md:gap-7 lg:grid-cols-3 lg:gap-8'
                : 'grid grid-cols-1 gap-4',
            )}
          >
            {jobs.map((job) => (
              <li key={job.id} className="h-auto min-h-0 w-full">
                <JobCard job={job} viewMode={viewMode} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="glass-panel mt-12 flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-border p-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/75 shadow-sm ring-1 ring-border dark:bg-white/10">
            <Inbox className="h-8 w-8 text-muted" strokeWidth={1.5} />
          </div>
          <h3 className="mt-6 text-lg font-semibold text-foreground">
            {hasActiveFilters
              ? 'No jobs match your filters'
              : tab === 'active'
                ? 'No active jobs found'
                : 'No draft jobs found'}
          </h3>
          <p className="mt-2 max-w-sm text-sm text-muted">
            {hasActiveFilters
              ? 'Try adjusting your search criteria or clearing your filters to see more results.'
              : tab === 'active'
                ? 'Get started by creating your first job posting. Our AI assistant will help you draft the perfect description.'
                : 'Start a new job posting to save a draft, or return to active jobs to continue hiring.'}
          </p>
          <div className="mt-8">
            {hasActiveFilters ? (
              <button
                onClick={clearFilters}
                className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground shadow-sm hover:bg-background"
              >
                Clear all filters
              </button>
            ) : (
              <Link
                to="/jobs/create"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[var(--color-primary)]/90"
              >
                <Plus className="-ml-0.5 h-5 w-5" strokeWidth={2.5} />
                Create your first job
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
