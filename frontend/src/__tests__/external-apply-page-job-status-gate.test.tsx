/** @vitest-environment jsdom */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Job } from '@/shared/types/domain';
import { ExternalApplyPage } from '@/features/candidate-portal/pages/ExternalApplyPage';

const fetchPublicJobMock = vi.hoisted(() => vi.fn());

vi.mock('@/features/candidate-portal/services/applyApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/candidate-portal/services/applyApi')>();
  return {
    ...actual,
    fetchPublicJob: fetchPublicJobMock,
  };
});

vi.mock('@/features/tenant/TenantContext', () => ({
  useTenant: () => ({
    tenant: {
      id: 'tenant-test',
      name: 'Test Org',
      subdomain: 'test',
      branding: { primaryColor: '#2563eb', secondaryColor: '#1d4ed8' },
    },
    setTenant: vi.fn(),
  }),
}));

function baseJob(overrides: Partial<Job>): Job {
  return {
    id: 'job-ext-1',
    title: 'Platform Engineer',
    department: 'Engineering',
    location: 'Remote',
    status: 'open',
    description: 'Build things',
    coreSkills: [],
    appliedCount: 0,
    evaluatedCount: 0,
    pendingCandidatesCount: 0,
    ...overrides,
  };
}

function renderApplyPage(job: Job) {
  fetchPublicJobMock.mockResolvedValue(job);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/apply/${job.id}`]}>
        <Routes>
          <Route path="/apply/:jobId" element={<ExternalApplyPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ExternalApplyPage job status gate', () => {
  afterEach(() => {
    cleanup();
    fetchPublicJobMock.mockReset();
  });

  beforeEach(() => {
    fetchPublicJobMock.mockReset();
  });

  it('renders the application form when the job is open', async () => {
    renderApplyPage(baseJob({ status: 'open' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /submit application/i })).toBeTruthy();
    });
    expect(screen.getByText(/drop your resume or tap to browse/i)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /browse open roles/i })).toBeNull();
  });

  it('does not render the form when the job is closed; shows factual gate copy only', async () => {
    renderApplyPage(baseJob({ status: 'closed' }));

    await waitFor(() => {
      expect(screen.getByText(/this role is no longer accepting applications/i)).toBeTruthy();
    });

    expect(screen.queryByRole('button', { name: /submit application/i })).toBeNull();
    expect(screen.queryByText(/drop your resume or tap to browse/i)).toBeNull();
    expect(
      screen.getByText(/new applications cannot be submitted for this position/i),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /browse open roles/i })).toBeNull();
  });

  it('shows paused-specific messaging when the job is paused', async () => {
    renderApplyPage(baseJob({ status: 'paused' }));

    await waitFor(() => {
      expect(screen.getByText(/applications for this role are temporarily unavailable/i)).toBeTruthy();
    });

    expect(
      screen.getByText(/new applications cannot be submitted until this posting is active again/i),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /submit application/i })).toBeNull();
  });

  it('shows the tenant name in the header on the closed state', async () => {
    renderApplyPage(baseJob({ status: 'closed' }));

    await waitFor(() => {
      expect(screen.getByText('Test Org')).toBeTruthy();
    });
  });
});
