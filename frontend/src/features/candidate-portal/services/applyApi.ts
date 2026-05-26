import { publicApi } from '@/shared/api/publicClient';
import { toApiRequestError, ApiRequestError } from '@/shared/api/errors';
import { isRecord, pickNumber, pickString } from '@/shared/lib/record';
import type { Job } from '@/shared/types/domain';
import { normalizeJob } from '@/features/jobs/services/jobNormalizers';

export type ExternalApplySkill = {
  skill_name: string;
  proficiency_level?: string;
};

export type ExternalApplyFormDataJson = {
  preferred_name: string;
  current_city: string;
  relocation_status: string;
  linkedin_url: string;
  portfolio_url: string;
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
  skills: ExternalApplySkill[];
  data_processing_consent: boolean;
  accuracy_declaration: boolean;
  privacy_notice_seen: boolean;
  privacy_notice_version: string;
  privacy_notice_seen_at: string;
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

export type ApplySubmitResponse = {
  message?: string;
  applicationId?: string;
};

export type ApplicationStatusValue =
  | 'submitted'
  | 'screening'
  | 'awaiting_audio'
  | 'processing'
  | 'review_ready'
  | 'shortlisted'
  | 'technical_interview'
  | 'hr_round'
  | 'offer'
  | 'rejected'
  | 'next_stage'
  | 'selected'
  | 'screening_failed'
  | 'processing_failed'
  | 'hired'
  | string;

export type ApplicationStatus = {
  id: string;
  status: ApplicationStatusValue;
  stage?: number;
  stage1Score?: number | null;
  updatedAt?: string;
};

export type Stage2OtpRequestResponse = {
  message?: string;
};

export type Stage2OtpVerifyResponse = {
  sessionToken: string;
  applicationId?: string;
};

export type Stage2FormResponses = {
  years_of_experience?: number | string;
  current_role?: string;
  notice_period?: string;
  questions?: Array<Record<string, unknown>>;
};

export type Stage2SubmitResponse = {
  message?: string;
  processingUuid?: string;
};

const APPLY_FORM_DATA_KEYS = [
  'preferred_name',
  'current_city',
  'relocation_status',
  'linkedin_url',
  'portfolio_url',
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
  'privacy_notice_seen',
  'privacy_notice_version',
  'privacy_notice_seen_at',
] as const;

export function serializeApplyFormData(data: ExternalApplyFormDataJson): string {
  const src = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of APPLY_FORM_DATA_KEYS) {
    const value = src[key];
    if (key === 'earliest_start_date') {
      if (value !== undefined && value !== null && String(value).trim() !== '') out[key] = value;
      continue;
    }
    if (value !== undefined) out[key] = value;
  }
  return JSON.stringify(out);
}

function isLikelyEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isLikelyPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

function isValidUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateApplyPayload(payload: ExternalApplyPayload): string | null {
  if (!payload.name.trim()) return 'Please enter your full name.';
  if (!isLikelyEmail(payload.email)) return 'Please enter a valid email address.';
  if (!isLikelyPhone(payload.phone)) return 'Please enter a valid phone number.';
  if (!payload.job_id.trim()) return 'Missing job id.';
  if (!(payload.resume instanceof File) || payload.resume.size === 0) return 'Please choose a resume file.';
  if (payload.resume.type !== 'application/pdf' && !payload.resume.name.toLowerCase().endsWith('.pdf')) {
    return 'Please upload a PDF resume.';
  }
  if (payload.resume.size > 5 * 1024 * 1024) return 'Resume must be 5MB or smaller.';
  const form = payload.form_data;
  if (!form.preferred_name.trim()) return 'Please enter your preferred name.';
  if (!form.current_city.trim()) return 'Please enter your current city.';
  if (!isValidUrl(form.linkedin_url) || !/linkedin\.com/i.test(form.linkedin_url)) {
    return 'Please enter a valid LinkedIn profile URL.';
  }
  if (form.portfolio_url && !isValidUrl(form.portfolio_url)) return 'Please enter a valid portfolio URL or leave it blank.';
  if (!form.current_role.trim()) return 'Please enter your current role.';
  if (!form.highest_qualification.trim()) return 'Please select your highest qualification.';
  if (!form.notice_period.trim()) return 'Please select your notice period.';
  if (!form.earliest_start_date?.trim()) return 'Please select your earliest start date.';
  if (!form.data_processing_consent || !form.accuracy_declaration || !form.privacy_notice_seen) {
    return 'Please confirm the consent and accuracy declarations.';
  }
  return null;
}

export async function fetchPublicJob(jobId: string): Promise<Job> {
  try {
    const { data } = await publicApi.get<unknown>(`/v1/jobs/${encodeURIComponent(jobId)}`);
    return normalizeJob(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function submitExternalApply(payload: ExternalApplyPayload): Promise<ApplySubmitResponse> {
  const validation = validateApplyPayload(payload);
  if (validation) throw new ApiRequestError(validation);
  try {
    const fd = new FormData();
    fd.append('name', payload.name.trim());
    fd.append('email', payload.email.trim());
    fd.append('phone', payload.phone.trim());
    fd.append('job_id', payload.job_id.trim());
    fd.append('recaptcha_token', payload.recaptcha_token.trim() || 'test_token');
    fd.append('resume', payload.resume, payload.resume.name);
    fd.append('form_data', serializeApplyFormData(payload.form_data));
    const { data } = await publicApi.post<unknown>('/v1/apply', fd);
    return {
      message: isRecord(data) ? pickString(data, 'message') : undefined,
      applicationId: isRecord(data) ? pickString(data, 'application_id', 'applicationId') : undefined,
    };
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function fetchApplicationStatus(applicationId: string): Promise<ApplicationStatus> {
  try {
    const { data } = await publicApi.get<unknown>(`/v1/applications/${encodeURIComponent(applicationId)}/status`);
    if (!isRecord(data)) throw new ApiRequestError('Invalid application status response');
    return {
      id: pickString(data, 'id', 'application_id', 'applicationId') ?? applicationId,
      status: pickString(data, 'status') ?? 'submitted',
      stage: pickNumber(data, 'stage'),
      stage1Score: pickNumber(data, 'stage1_score', 'stage1Score') ?? null,
      updatedAt: pickString(data, 'updated_at', 'updatedAt'),
    };
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function requestStage2Otp(token: string): Promise<Stage2OtpRequestResponse> {
  const safeToken = token.trim();
  if (!safeToken) throw new ApiRequestError('Missing Stage 2 token');
  try {
    const { data } = await publicApi.post<unknown>(`/v1/applications/${encodeURIComponent(safeToken)}/verify`, {});
    return { message: isRecord(data) ? pickString(data, 'message') : undefined };
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function verifyStage2Otp(token: string, otp: string): Promise<Stage2OtpVerifyResponse> {
  const safeToken = token.trim();
  const safeOtp = otp.trim();
  if (!safeToken) throw new ApiRequestError('Missing Stage 2 token');
  if (!safeOtp) throw new ApiRequestError('Please enter the OTP code.');
  try {
    const { data } = await publicApi.post<unknown>(`/v1/applications/${encodeURIComponent(safeToken)}/verify`, { otp: safeOtp });
    if (!isRecord(data)) throw new ApiRequestError('Invalid OTP verification response');
    const sessionToken = pickString(data, 'session_token', 'sessionToken');
    if (!sessionToken) throw new ApiRequestError('Verification response missing session token');
    return {
      sessionToken,
      applicationId: pickString(data, 'application_id', 'applicationId'),
    };
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function submitStage2Audio(
  token: string,
  sessionToken: string,
  audioBlob: Blob,
  formResponses: Stage2FormResponses,
): Promise<Stage2SubmitResponse> {
  const safeToken = token.trim();
  if (!safeToken) throw new ApiRequestError('Missing Stage 2 token');
  if (!sessionToken.trim()) throw new ApiRequestError('Please verify your OTP before submitting.');
  if (!audioBlob || audioBlob.size === 0) throw new ApiRequestError('Recording is empty. Please record before submitting.');
  try {
    const ext = audioBlob.type.includes('webm') ? 'webm' : audioBlob.type.includes('ogg') ? 'ogg' : 'audio';
    const fd = new FormData();
    fd.append('audio', audioBlob, `stage2-response.${ext}`);
    fd.append('form_responses', JSON.stringify(formResponses ?? {}));
    const { data } = await publicApi.post<unknown>(`/v1/applications/${encodeURIComponent(safeToken)}/stage2`, fd, {
      headers: { Authorization: `Bearer ${sessionToken.trim()}` },
    });
    return {
      message: isRecord(data) ? pickString(data, 'message') : undefined,
      processingUuid: isRecord(data) ? pickString(data, 'processing_uuid', 'processingUuid') : undefined,
    };
  } catch (error) {
    throw toApiRequestError(error);
  }
}
