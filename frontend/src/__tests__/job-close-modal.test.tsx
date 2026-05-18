/** @vitest-environment jsdom */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CloseJobModal } from '@/features/jobs/components/CloseJobModal';
import type { Job } from '@/shared/types/domain';

const mutateMock = vi.hoisted(() =>
  vi.fn((_arg: undefined, opts?: { onSuccess?: () => void }) => {
    opts?.onSuccess?.();
  }),
);

vi.mock('@/features/jobs/hooks/useJobs', () => ({
  useCloseJob: () => ({
    mutate: mutateMock,
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  }),
}));

const baseJob: Job = {
  id: 'job-modal-1',
  title: 'Design Lead',
  department: 'Design',
  location: 'Remote',
  status: 'open',
  description: 'Desc',
  coreSkills: [],
  appliedCount: 0,
  evaluatedCount: 0,
  pendingCandidatesCount: 0,
};

describe('CloseJobModal', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mutateMock.mockClear();
  });

  it('confirms close invokes useCloseJob mutate and then onClose', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CloseJobModal job={baseJob} onClose={onClose} />);

    expect(screen.getByRole('dialog', { name: /close job/i })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /design lead/i })).toBeTruthy();

    const dialog = screen.getByRole('dialog', { name: /close job/i });
    await user.click(within(dialog).getByRole('button', { name: /^close job$/i }));

    expect(mutateMock).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('cancel does not call mutate', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<CloseJobModal job={baseJob} onClose={onClose} />);

    const dialog = screen.getByRole('dialog', { name: /close job/i });
    await user.click(within(dialog).getByRole('button', { name: /^cancel$/i }));

    expect(mutateMock).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
