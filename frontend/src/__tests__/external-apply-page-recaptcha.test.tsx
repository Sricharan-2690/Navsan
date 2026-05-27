/** @vitest-environment jsdom */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Job } from '@/shared/types/domain';
import { ExternalApplyPage } from '@/features/candidate-portal/pages/ExternalApplyPage';

const fetchPublicJobMock = vi.hoisted(() => vi.fn());
const submitExternalApplyMock = vi.hoisted(() => vi.fn());

vi.mock('@/features/candidate-portal/services/applyApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/candidate-portal/services/applyApi')>();
  return {
    ...actual,
    fetchPublicJob: fetchPublicJobMock,
    submitExternalApply: submitExternalApplyMock,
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

function baseJob(): Job {
  return {
    id: 'job-ext-recaptcha',
    title: 'Software Developer',
    department: 'Engineering',
    location: 'Remote',
    status: 'open',
    description: 'Write robust tests',
    coreSkills: [],
    appliedCount: 0,
    evaluatedCount: 0,
    pendingCandidatesCount: 0,
  };
}

function renderApplyPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/apply/job-ext-recaptcha']}>
        <Routes>
          <Route path="/apply/:jobId" element={<ExternalApplyPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function waitForApplyForm() {
  await screen.findByRole('button', { name: /submit application/i });
}

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<{
    name: string;
    email: string;
    phone: string;
    linkedin: string;
    city: string;
    currentRole: string;
    qualification: string;
    noticePeriod: string;
    startDate: string;
    relocationStatus: string;
    keepProfile: boolean;
  }> = {},
) {
  const values = {
    name: 'Alice Doe',
    email: 'alice@example.com',
    phone: '+1234567890',
    linkedin: 'https://linkedin.com/in/alicedoe',
    city: 'Bangalore',
    currentRole: 'Engineer',
    qualification: 'Bachelor’s',
    noticePeriod: 'Immediate',
    startDate: '2026-06-01',
    relocationStatus: 'open to relocate',
    keepProfile: false,
    ...overrides,
  };

  const file = new File(['dummy content'], 'resume.pdf', { type: 'application/pdf' });
  const fileInput = screen.getByLabelText(/drop your resume or tap to browse/i) as HTMLInputElement;
  await user.upload(fileInput, file);

  await user.type(screen.getByLabelText(/^Full name/i), values.name);
  await user.type(screen.getByLabelText(/^Email/i), values.email);
  await user.type(screen.getByLabelText(/^Phone/i), values.phone);
  await user.type(screen.getByLabelText(/^LinkedIn URL/i), values.linkedin);
  await user.type(screen.getByLabelText(/^Current city/i), values.city);
  await user.type(screen.getByLabelText(/^Current role/i), values.currentRole);
  await user.selectOptions(screen.getByLabelText(/^Highest qualification/i), values.qualification);
  await user.selectOptions(screen.getByLabelText(/^Notice period/i), values.noticePeriod);
  await user.type(screen.getByLabelText(/^Earliest start date/i), values.startDate);
  await user.selectOptions(screen.getByLabelText(/^Relocation status/i), values.relocationStatus);

  const authGroup = screen.getByRole('radiogroup', { name: /work authorization/i });
  await user.click(within(authGroup).getAllByRole('radio')[0]);

  const sponsorshipGroup = screen.getByRole('radiogroup', { name: /visa sponsorship/i });
  await user.click(within(sponsorshipGroup).getAllByRole('radio')[1]);

  const consentCheckboxes = screen.getAllByRole('checkbox');
  if (values.keepProfile) {
    await user.click(consentCheckboxes[0]);
  }
  await user.click(consentCheckboxes[1]);
  await user.click(consentCheckboxes[2]);
}

function getSubmittedPayload() {
  return submitExternalApplyMock.mock.calls.at(-1)?.[0];
}

describe('ExternalApplyPage reCAPTCHA Integration', () => {
  beforeEach(() => {
    fetchPublicJobMock.mockResolvedValue(baseJob());
    submitExternalApplyMock.mockResolvedValue({ success: true, applicationId: 'app-123' });
    
    // Clear DOM and window grecaptcha
    const existing = document.getElementById('recaptcha-v3-script');
    if (existing) {
      existing.remove();
    }
    delete (window as any).grecaptcha;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('submits application with test_token fallback when VITE_RECAPTCHA_SITE_KEY is empty', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', '');
    const user = userEvent.setup();
    renderApplyPage();
    await waitForApplyForm();
    await fillRequiredFields(user, { keepProfile: true });

    await user.click(screen.getByRole('button', { name: /submit application/i }));

    await waitFor(() => {
      expect(submitExternalApplyMock).toHaveBeenCalled();
    });

    const payload = getSubmittedPayload();
    expect(payload.recaptcha_token).toBe('test_token');
  });

  it('submits application with Google reCAPTCHA v3 token when VITE_RECAPTCHA_SITE_KEY is provided', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'my-google-recaptcha-site-key');
    const user = userEvent.setup();
    renderApplyPage();

    // Mock live window grecaptcha
    const executeMock = vi.fn().mockResolvedValue('secure-recaptcha-token-abc');
    window.grecaptcha = {
      ready: (cb) => cb(),
      execute: executeMock,
    };

    let script: HTMLScriptElement | null = null;
    await waitFor(() => {
      script = document.getElementById('recaptcha-v3-script') as HTMLScriptElement;
      expect(script).toBeTruthy();
    });
    script!.dispatchEvent(new Event('load'));

    await waitForApplyForm();
    await fillRequiredFields(user, {
      name: 'Bob Smith',
      email: 'bob@example.com',
      linkedin: 'https://linkedin.com/in/bobsmith',
      city: 'New York',
      currentRole: 'Developer',
      qualification: 'Master’s',
      noticePeriod: '30 days',
      startDate: '2026-07-01',
      relocationStatus: 'not relocating',
    });

    await user.click(screen.getByRole('button', { name: /submit application/i }));

    await waitFor(() => {
      expect(submitExternalApplyMock).toHaveBeenCalled();
    });

    const payload = getSubmittedPayload();
    expect(payload.recaptcha_token).toBe('secure-recaptcha-token-abc');
    expect(executeMock).toHaveBeenCalledWith('my-google-recaptcha-site-key', { action: 'submit_application' });
  });

  it('shows an error and stops submission when token generation fails for a configured site key', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'my-google-recaptcha-site-key');
    const user = userEvent.setup();
    renderApplyPage();

    const executeMock = vi.fn().mockRejectedValue(new Error('boom'));
    window.grecaptcha = {
      ready: (cb) => cb(),
      execute: executeMock,
    };

    let script: HTMLScriptElement | null = null;
    await waitFor(() => {
      script = document.getElementById('recaptcha-v3-script') as HTMLScriptElement;
      expect(script).toBeTruthy();
    });
    script!.dispatchEvent(new Event('load'));

    await waitForApplyForm();
    await fillRequiredFields(user);

    await user.click(screen.getByRole('button', { name: /submit application/i }));

    await waitFor(() => {
      expect(screen.getByText(/security verification could not be completed/i)).toBeTruthy();
    });

    expect(executeMock).toHaveBeenCalledWith('my-google-recaptcha-site-key', { action: 'submit_application' });
    expect(submitExternalApplyMock).not.toHaveBeenCalled();
  });
});
