/** @vitest-environment jsdom */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CloseJobModal } from '@/features/jobs/components/CloseJobModal';
import type { Job } from '@/shared/types/domain';

vi.mock('@/features/jobs/hooks/useJobs', () => ({
  useCloseJob: () => ({
    mutate: vi.fn(),
    isPending: true,
    isError: false,
    error: null,
    reset: vi.fn(),
  }),
}));

const baseJob: Job = {
  id: 'job-pending',
  title: 'Pending Role',
  department: 'Ops',
  location: 'Hybrid',
  status: 'open',
  description: 'Desc',
  coreSkills: [],
  appliedCount: 0,
  evaluatedCount: 0,
  pendingCandidatesCount: 0,
};

describe('CloseJobModal · pending state', () => {
  afterEach(() => {
    cleanup();
  });

  it('disables cancel and shows Closing… on the confirm control', () => {
    const onClose = vi.fn();
    render(<CloseJobModal job={baseJob} onClose={onClose} />);

    const dialog = screen.getByRole('dialog', { name: /close job/i });
    const confirm = dialog.querySelector('button:last-of-type') as HTMLButtonElement;
    expect(confirm?.textContent).toMatch(/closing/i);

    const cancel = dialog.querySelector('button:first-of-type') as HTMLButtonElement;
    expect(cancel?.disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
