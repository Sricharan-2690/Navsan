// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import { emptyDraft } from '@/features/jobs/createjob/draftHelpers';

vi.mock('@/features/jobs/services/jobsApi', () => ({
  createJob: vi.fn(),
}));

afterEach(() => {
  cleanup();
});

function renderCreateJobDraftStep(title: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CreateJobDraftStep initialDraft={{ ...emptyDraft(), title }} onBack={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CreateJobDraftStep title input', () => {
  it('applies theme border and surface classes so the title field stays visible', () => {
    renderCreateJobDraftStep('Platform Engineer');

    const titleInput = screen.getByDisplayValue('Platform Engineer');
    expect(titleInput.className).toContain('border');
    expect(titleInput.className).toContain('border-line');
    expect(titleInput.className).toContain('bg-surface');
    expect(titleInput.className).toContain('rounded-md');
  });

  it('does not use a transparent background that hides the title field edge', () => {
    renderCreateJobDraftStep('Staff Engineer');

    const titleInput = screen.getByDisplayValue('Staff Engineer');
    expect(titleInput.className).not.toContain('bg-transparent');
  });

  it('keeps title typography larger while sharing standard draft field chrome', () => {
    renderCreateJobDraftStep('Lead Designer');

    const titleInput = screen.getByDisplayValue('Lead Designer');
    const seniorityInput = screen.getByDisplayValue('Mid');

    expect(titleInput.className).toContain('text-[20px]');
    expect(titleInput.className).toContain('font-semibold');
    expect(seniorityInput.className).toContain('text-[14px]');
    expect(seniorityInput.className).toContain('border-line');
    expect(seniorityInput.className).toContain('bg-surface');
  });
});
