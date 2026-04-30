import { multipartApi } from '@/services/api';
import { toApiRequestError } from '@/services/apiError';

export type ExternalApplySkill = {
  skill_name: string;
  proficiency_level: string;
};

/**
 * Keys sent inside multipart `form_data` (JSON string). Matches API contract — no
 * `job_id` / `recaptcha_token` here (those are separate multipart fields).
 */
export const APPLY_FORM_DATA_KEYS = [
  'preferred_name',
  'current_city',
  'relocation_status',
  'linkedin_url',
  'portfolio_url',
  'gender_identity',
  'disability_status',
  'veteran_status',
  'future_opportunities_consent',
  'years_of_experience',
  'current_role',
  'highest_qualification',
  'notice_period',
  'earliest_start_date',
  'expected_ctc',
  'current_ctc',
  'work_auth_status',
  'visa_sponsorship_needed',
  'has_relative',
  'has_non_compete',
  'other_conflict',
  'skills',
  'data_processing_consent',
  'accuracy_declaration',
] as const;

export type ApplyFormDataKey = (typeof APPLY_FORM_DATA_KEYS)[number];

/** Full questionnaire; only {@link APPLY_FORM_DATA_KEYS} are serialized for the API. */
export type ExternalApplyFormDataJson = {
  preferred_name: string;
  current_city: string;
  relocation_status: string;
  linkedin_url: string;
  portfolio_url: string;
  gender_identity: string;
  disability_status: string;
  veteran_status: string;
  future_opportunities_consent: boolean;
  years_of_experience: number;
  current_role: string;
  highest_qualification: string;
  notice_period: string;
  earliest_start_date?: string;
  expected_ctc: number;
  current_ctc: number;
  work_auth_status: boolean;
  visa_sponsorship_needed: boolean;
  has_relative: boolean;
  has_non_compete: boolean;
  other_conflict: boolean;
  data_processing_consent: boolean;
  accuracy_declaration: boolean;
  /** Collected in UI only; not sent in `form_data` JSON. */
  relative_details?: string | null;
  non_compete_details?: string | null;
  other_conflict_details?: string | null;
  privacy_notice_seen?: boolean;
  privacy_notice_seen_at?: string;
  skills?: ExternalApplySkill[];
};

/** Typical success body from `POST /v1/apply`. */
export type ApplySubmitResponse = {
  message?: string;
  application_id?: string;
};

export type ExternalApplyPayload = {
  name: string;
  email: string;
  phone: string;
  job_id: string;
  recaptcha_token: string;
  resume: File;
  form_data: ExternalApplyFormDataJson;
};

function defaultRecaptchaToken(): string {
  return import.meta.env.VITE_APPLY_RECAPTCHA_TOKEN?.trim() || 'test_token';
}

/**
 * Build the `form_data` multipart part: only contract keys, fixed order, no extra keys.
 * Omits `earliest_start_date` when missing or blank.
 */
export function serializeApplyFormData(data: ExternalApplyFormDataJson): string {
  const src = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of APPLY_FORM_DATA_KEYS) {
    const v = src[key];
    if (key === 'earliest_start_date') {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        out[key] = v;
      }
      continue;
    }
    if (v !== undefined) {
      out[key] = v;
    }
  }
  return JSON.stringify(out);
}

/** Client-side checks before `FormData` + POST. */
export function validateApplyPayload(payload: ExternalApplyPayload): string | null {
  if (!payload.name.trim()) return 'Please enter your full name.';
  if (!payload.email.trim()) return 'Please enter your email.';
  if (!payload.phone.trim()) return 'Please enter your phone number.';
  if (!payload.job_id.trim()) return 'Missing job id.';
  if (!(payload.resume instanceof File) || payload.resume.size === 0) {
    return 'Please choose a resume file.';
  }
  const fd = payload.form_data;
  if (!fd.preferred_name.trim()) return 'Please enter a preferred name.';
  if (!fd.current_city.trim()) return 'Please enter your current city.';
  if (!fd.current_role.trim()) return 'Please enter your current role.';
  if (!fd.highest_qualification.trim()) return 'Please select highest qualification.';
  if (!fd.notice_period.trim()) return 'Please select a notice period.';
  if (!fd.earliest_start_date?.trim()) return 'Please select an earliest start date.';
  if (!fd.linkedin_url.trim()) return 'Please enter your LinkedIn URL.';
  if (!fd.data_processing_consent || !fd.accuracy_declaration) {
    return 'Please confirm data processing and accuracy.';
  }
  if (!fd.privacy_notice_seen) {
    return 'Please confirm you have read the privacy notice.';
  }
  return null;
}

export async function submitExternalApply(
  payload: ExternalApplyPayload,
): Promise<ApplySubmitResponse> {
  const jobId = payload.job_id.trim();
  if (!jobId) {
    throw new Error('Missing job_id');
  }
  const recaptcha = payload.recaptcha_token.trim() || defaultRecaptchaToken();

  try {
    const fd = new FormData();

    fd.append('name', payload.name.trim());
    fd.append('email', payload.email.trim());
    fd.append('phone', payload.phone.trim());
    fd.append('job_id', jobId);
    fd.append('recaptcha_token', recaptcha);
    fd.append('resume', payload.resume, payload.resume.name);
    fd.append('form_data', serializeApplyFormData(payload.form_data));

    const { data } = await multipartApi.post<ApplySubmitResponse>('/v1/apply', fd);
    return data;
  } catch (e) {
    throw toApiRequestError(e);
  }
}
