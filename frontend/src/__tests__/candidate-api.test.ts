import { describe, expect, it } from 'vitest';
import { buildPublicApiHeaders } from '@/shared/api/publicClient';
import {
  serializeApplyFormData,
  validateApplyPayload,
  type ExternalApplyFormDataJson,
  type ExternalApplyPayload,
} from '@/features/candidate-portal/services/applyApi';

const formData: ExternalApplyFormDataJson = {
  preferred_name: 'Neha',
  current_city: 'Pune',
  relocation_status: 'open to discuss',
  linkedin_url: 'https://www.linkedin.com/in/neha',
  portfolio_url: '',
  future_opportunities_consent: false,
  years_of_experience: 4,
  current_role: 'Frontend Engineer',
  highest_qualification: "Bachelor's degree",
  notice_period: '30 days',
  earliest_start_date: '2026-05-10',
  expected_ctc: 2500000,
  current_ctc: 1800000,
  work_auth_status: true,
  visa_sponsorship_needed: false,
  has_relative: false,
  has_non_compete: false,
  other_conflict: false,
  skills: [{ skill_name: 'React', proficiency_level: 'Advanced' }],
  data_processing_consent: true,
  accuracy_declaration: true,
  privacy_notice_seen: true,
  privacy_notice_version: '1.0',
  privacy_notice_seen_at: '2026-05-01T00:00:00.000Z',
};

describe('candidate API helpers', () => {
  it('serializes only backend form_data fields', () => {
    const serialized = JSON.parse(serializeApplyFormData(formData)) as Record<string, unknown>;

    expect(serialized).toMatchObject({
      preferred_name: 'Neha',
      current_city: 'Pune',
      linkedin_url: 'https://www.linkedin.com/in/neha',
      data_processing_consent: true,
      accuracy_declaration: true,
      privacy_notice_seen: true,
      privacy_notice_version: '1.0',
    });
    expect(serialized).toHaveProperty('privacy_notice_seen_at', '2026-05-01T00:00:00.000Z');
  });

  it('validates the candidate apply payload before multipart submit', () => {
    const payload: ExternalApplyPayload = {
      name: 'Neha Verma',
      email: 'neha@example.com',
      phone: '9123456780',
      job_id: 'job-1',
      recaptcha_token: 'test_token',
      resume: new File(['resume'], 'resume.pdf', { type: 'application/pdf' }),
      form_data: formData,
    };

    expect(validateApplyPayload(payload)).toBeNull();
    expect(validateApplyPayload({ ...payload, email: 'not-email' })).toBe('Please enter a valid email address.');
  });

  it('builds public headers without recruiter authorization', () => {
    expect(buildPublicApiHeaders('tenant-1')).toEqual({
      'ngrok-skip-browser-warning': 'true',
      'x-tenant-id': 'tenant-1',
    });
  });
});
