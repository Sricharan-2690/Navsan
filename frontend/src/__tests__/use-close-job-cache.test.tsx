/** @vitest-environment jsdom */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCloseJob } from '@/features/jobs/hooks/useJobs';

const closeJobMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/features/jobs/services/jobsApi', () => ({
  closeJob: closeJobMock,
  fetchJobs: vi.fn(),
  fetchJob: vi.fn(),
  fetchJobApplicants: vi.fn(),
}));

function CloseHarness({ jobId }: { jobId: string }) {
  const m = useCloseJob(jobId);
  return (
    <button type="button" onClick={() => m.mutate()}>
      trigger-close
    </button>
  );
}

describe('useCloseJob', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    closeJobMock.mockClear();
  });

  it('calls closeJob with the job id and invalidates jobs queries on success', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    render(
      <QueryClientProvider client={queryClient}>
        <CloseHarness jobId="job-cache-1" />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: /trigger-close/i }));

    await waitFor(() => expect(closeJobMock).toHaveBeenCalledWith('job-cache-1'));
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['jobs'] })),
    );
    await waitFor(() =>
      expect(invalidateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['jobs', 'job-cache-1'] }),
      ),
    );
  });
});
