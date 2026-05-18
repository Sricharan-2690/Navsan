import type { Job, JobStatus } from '@/shared/types/domain';

export type RolesListStatusCounts = Record<JobStatus | 'all', number>;

export function filterJobsForRolesToolbar(
  jobs: Job[],
  opts: { search: string; status: JobStatus | 'all'; department: string | 'all' },
): Job[] {
  const term = opts.search.trim().toLowerCase();
  return jobs.filter((job) => {
    if (opts.status !== 'all' && job.status !== opts.status) return false;
    if (opts.department !== 'all' && job.department !== opts.department) return false;
    if (!term) return true;
    const haystack = `${job.title} ${job.department} ${job.location ?? ''}`.toLowerCase();
    return haystack.includes(term);
  });
}

export function computeRolesListStatusCounts(jobs: Job[]): RolesListStatusCounts {
  return {
    all: jobs.length,
    open: jobs.filter((j) => j.status === 'open').length,
    draft: jobs.filter((j) => j.status === 'draft').length,
    paused: jobs.filter((j) => j.status === 'paused').length,
    closed: jobs.filter((j) => j.status === 'closed').length,
  };
}
