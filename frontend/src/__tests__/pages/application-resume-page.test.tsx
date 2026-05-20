/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApplicationResumePage } from '@/features/candidates/pages/ApplicationResumePage';

const fetchApplicationResumeMock = vi.hoisted(() => vi.fn());
const fetchApplicationReportMock = vi.hoisted(() => vi.fn());

vi.mock('@/features/candidates/services/candidatesApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/candidates/services/candidatesApi')>();
  return {
    ...actual,
    fetchApplicationResume: fetchApplicationResumeMock,
    fetchApplicationReport: fetchApplicationReportMock,
  };
});

const APPLICATION_ID = '66666666-6666-6666-6666-666666666669';
const JOB_ID = '77777777-7777-7777-7777-777777777777';

function pdfBlob() {
  return new Blob(['%PDF-1.4'], { type: 'application/pdf' });
}

function renderResumePage() {
  fetchApplicationReportMock.mockResolvedValue({
    candidate: { name: 'Jane Doe' },
    status: 'screened',
  });

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[`/jobs/${JOB_ID}/candidates/${APPLICATION_ID}/resume`]}
      >
        <Routes>
          <Route
            path="/jobs/:jobId/candidates/:applicationId/resume"
            element={<ApplicationResumePage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ApplicationResumePage', () => {
  const createObjectURLMock = vi.fn(() => 'blob:mock-resume');
  const revokeObjectURLMock = vi.fn();

  beforeEach(() => {
    fetchApplicationResumeMock.mockReset();
    fetchApplicationReportMock.mockReset();
    createObjectURLMock.mockClear();
    revokeObjectURLMock.mockClear();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createObjectURLMock,
      revokeObjectURL: revokeObjectURLMock,
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders the resume iframe after a successful fetch (positive)', async () => {
    fetchApplicationResumeMock.mockResolvedValue(pdfBlob());
    renderResumePage();

    await waitFor(() => {
      expect(screen.getByTitle(/jane doe resume/i)).toBeTruthy();
    });
    expect(fetchApplicationResumeMock).toHaveBeenCalledWith(APPLICATION_ID);
  });

  it('retry re-runs the resume fetch through useEffect instead of an inline handler (positive)', async () => {
    fetchApplicationResumeMock
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(pdfBlob());

    renderResumePage();
    const user = userEvent.setup();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByTitle(/jane doe resume/i)).toBeTruthy();
    });
    expect(fetchApplicationResumeMock).toHaveBeenCalledTimes(2);
  });

  it('revokes the object URL when navigating away after a successful load (negative)', async () => {
    fetchApplicationResumeMock.mockResolvedValue(pdfBlob());
    const { unmount } = renderResumePage();

    await waitFor(() => {
      expect(screen.getByTitle(/jane doe resume/i)).toBeTruthy();
    });

    unmount();
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-resume');
  });
});
