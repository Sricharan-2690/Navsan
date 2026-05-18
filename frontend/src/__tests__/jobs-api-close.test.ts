import { describe, it, expect, vi, afterEach } from 'vitest';
import { api } from '@/shared/api/client';
import { closeJob, fetchJobs } from '@/features/jobs/services/jobsApi';

describe('jobs API client: close + list payloads', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('closeJob sends DELETE to /v1/jobs/:id with encoded job id', async () => {
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: { message: 'Job closed successfully' } } as never);
    await closeJob('550e8400-e29b-41d4-a716-446655440000');
    expect(del).toHaveBeenCalledTimes(1);
    expect(del.mock.calls[0]?.[0]).toBe('/v1/jobs/550e8400-e29b-41d4-a716-446655440000');
  });

  it('closeJob encodes special characters in the job id path segment', async () => {
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: {} } as never);
    await closeJob('job/with%chars');
    expect(del.mock.calls[0]?.[0]).toBe('/v1/jobs/job%2Fwith%25chars');
  });

  it('fetchJobs normalizes active + closed jobs from wrapped { jobs } response', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        jobs: [
          {
            id: 'open-1',
            title: 'Open',
            status: 'active',
            department: 'Eng',
            location: 'Remote',
            match_threshold: 60,
            applied_count: 0,
            evaluated_count: 0,
            pending_candidates_count: 0,
            job_metadata: {},
          },
          {
            id: 'closed-1',
            title: 'Closed',
            status: 'closed',
            department: 'Eng',
            location: 'Remote',
            match_threshold: 60,
            applied_count: 2,
            evaluated_count: 1,
            pending_candidates_count: 1,
            job_metadata: {},
          },
        ],
      },
    } as never);

    const jobs = await fetchJobs();
    expect(jobs).toHaveLength(2);
    const open = jobs.find((j) => j.id === 'open-1');
    const closed = jobs.find((j) => j.id === 'closed-1');
    expect(open?.status).toBe('open');
    expect(closed?.status).toBe('closed');
  });

  it('fetchJobs forwards location and department query params', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: { jobs: [] } } as never);
    await fetchJobs({ location: 'BLR', department: 'Eng' });
    expect(get).toHaveBeenCalledWith('/v1/jobs', { params: { location: 'BLR', department: 'Eng' } });
  });
});
