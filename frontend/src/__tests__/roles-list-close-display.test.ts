import { describe, it, expect } from 'vitest';
import type { Job } from '@/shared/types/domain';
import {
  computeRolesListStatusCounts,
  filterJobsForRolesToolbar,
} from '@/features/jobs/utils/rolesListFilters';

function job(partial: Partial<Job> & Pick<Job, 'id' | 'title' | 'status'>): Job {
  return {
    department: 'Engineering',
    location: 'Remote',
    description: '',
    matchThreshold: 60,
    coreSkills: [],
    appliedCount: 0,
    evaluatedCount: 0,
    pendingCandidatesCount: 0,
    ...partial,
  };
}

describe('roles list: open vs closed display (toolbar filter + counts)', () => {
  const sample: Job[] = [
    job({ id: '1', title: 'Open Role A', status: 'open', department: 'Eng' }),
    job({ id: '2', title: 'Closed Role B', status: 'closed', department: 'Eng' }),
    job({ id: '3', title: 'Open Role C', status: 'open', department: 'Sales' }),
    job({ id: '4', title: 'Paused Role', status: 'paused', department: 'Eng' }),
  ];

  it('computeRolesListStatusCounts counts open and closed separately from the same list', () => {
    const counts = computeRolesListStatusCounts(sample);
    expect(counts.all).toBe(4);
    expect(counts.open).toBe(2);
    expect(counts.closed).toBe(1);
    expect(counts.paused).toBe(1);
    expect(counts.draft).toBe(0);
  });

  it('filter status "all" returns both open and closed jobs', () => {
    const out = filterJobsForRolesToolbar(sample, {
      search: '',
      status: 'all',
      department: 'all',
    });
    const statuses = new Set(out.map((j) => j.status));
    expect(statuses.has('open')).toBe(true);
    expect(statuses.has('closed')).toBe(true);
    expect(out).toHaveLength(4);
  });

  it('filter status "open" excludes closed jobs', () => {
    const out = filterJobsForRolesToolbar(sample, {
      search: '',
      status: 'open',
      department: 'all',
    });
    expect(out.every((j) => j.status === 'open')).toBe(true);
    expect(out).toHaveLength(2);
  });

  it('filter status "closed" shows only closed jobs', () => {
    const out = filterJobsForRolesToolbar(sample, {
      search: '',
      status: 'closed',
      department: 'all',
    });
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe('2');
    expect(out[0]?.status).toBe('closed');
  });

  it('search + closed filter still respects closed status (no open leakage)', () => {
    const out = filterJobsForRolesToolbar(sample, {
      search: 'Role',
      status: 'closed',
      department: 'all',
    });
    expect(out).toHaveLength(1);
    expect(out[0]?.status).toBe('closed');
  });

  it('department filter combines with closed status', () => {
    const mixed: Job[] = [
      job({ id: 'a', title: 'X', status: 'closed', department: 'Eng' }),
      job({ id: 'b', title: 'Y', status: 'closed', department: 'Sales' }),
    ];
    const out = filterJobsForRolesToolbar(mixed, {
      search: '',
      status: 'closed',
      department: 'Eng',
    });
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe('a');
  });

  it('empty list yields zero counts including closed', () => {
    const counts = computeRolesListStatusCounts([]);
    expect(counts.all).toBe(0);
    expect(counts.open).toBe(0);
    expect(counts.closed).toBe(0);
  });
});
