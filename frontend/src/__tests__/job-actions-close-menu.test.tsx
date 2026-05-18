/** @vitest-environment jsdom */

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { JobActionsMenu } from '@/features/jobs/components/JobActionsMenu';
import type { Job } from '@/shared/types/domain';

function makeJob(overrides: Partial<Job> & Pick<Job, 'id' | 'title' | 'status'>): Job {
  return {
    department: 'Engineering',
    location: 'Remote',
    description: 'Job description body',
    coreSkills: [],
    appliedCount: 0,
    evaluatedCount: 0,
    pendingCandidatesCount: 0,
    ...overrides,
  };
}

describe('JobActionsMenu · open vs closed behaviour', () => {
  afterEach(() => {
    cleanup();
  });

  it('for an open job, menu offers Close job', async () => {
    const user = userEvent.setup();
    const job = makeJob({ id: 'open-1', title: 'Open Role', status: 'open' });
    const { container } = render(<JobActionsMenu job={job} />);

    const trigger = within(container).getByRole('button', { name: /role actions/i });
    await user.click(trigger);

    expect(within(container).getByRole('menuitem', { name: /^close job$/i })).toBeTruthy();
    expect(within(container).queryByRole('menuitem', { name: /reopen job/i })).toBeNull();
  });

  it('for a closed job, menu hides Close job and shows disabled reopen', async () => {
    const user = userEvent.setup();
    const job = makeJob({ id: 'closed-1', title: 'Closed Role', status: 'closed' });
    const { container } = render(<JobActionsMenu job={job} />);

    const trigger = within(container).getByRole('button', { name: /role actions/i });
    await user.click(trigger);

    expect(within(container).queryByRole('menuitem', { name: /^close job$/i })).toBeNull();
    const reopen = within(container).getByRole('menuitem', { name: /reopen job · admin only/i });
    expect(reopen).toBeTruthy();
    expect((reopen as HTMLButtonElement).disabled).toBe(true);
  });
});
