import { api, isAxiosError, multipartApi } from '@/services/api';
import { ApiRequestError, isRecord, toApiRequestError } from '@/services/apiError';

/**
 * Stage 2 candidate flow service. Talks to:
 *   POST /v1/applications/:token/verify   (OTP request + OTP verify two-step)
 *   POST /v1/applications/:token/stage2   (audio upload, requires session JWT)
 *
 * The session JWT issued by `/verify` is a candidate-only token (different from
 * the recruiter JWT injected by axios interceptors). It is passed explicitly per
 * call as an `Authorization: Bearer …` header and never persisted to storage.
 */

export type Stage2OtpRequestResponse = {
  message?: string;
};

export type Stage2OtpVerifyResponse = {
  sessionToken: string;
  applicationId?: string;
};

export type Stage2SubmitResponse = {
  message?: string;
  processingUuid?: string;
};

export type Stage2FormResponses = {
  years_of_experience?: number | string;
  current_role?: string;
  notice_period?: string;
  [key: string]: unknown;
};

function pickString(r: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
}

/**
 * Step 1 of OTP flow: triggers email send. POST with no body.
 * The API treats a missing `otp` body field as the request-OTP step.
 */
export async function requestStage2Otp(token: string): Promise<Stage2OtpRequestResponse> {
  const safeToken = token?.trim();
  if (!safeToken) {
    throw new ApiRequestError('Missing Stage 2 token');
  }
  try {
    const { data } = await api.post<unknown>(
      `/v1/applications/${encodeURIComponent(safeToken)}/verify`,
      {},
    );
    if (isRecord(data)) {
      return { message: pickString(data, 'message') };
    }
    return {};
  } catch (e) {
    throw toApiRequestError(e);
  }
}

/**
 * Step 2 of OTP flow: verify the code, returns the candidate session JWT.
 */
export async function verifyStage2Otp(
  token: string,
  otp: string,
): Promise<Stage2OtpVerifyResponse> {
  const safeToken = token?.trim();
  const safeOtp = otp?.trim();
  if (!safeToken) throw new ApiRequestError('Missing Stage 2 token');
  if (!safeOtp) throw new ApiRequestError('Please enter the OTP code.');

  try {
    const { data } = await api.post<unknown>(
      `/v1/applications/${encodeURIComponent(safeToken)}/verify`,
      { otp: safeOtp },
    );
    if (!isRecord(data)) {
      throw new ApiRequestError('Verify response was not an object');
    }
    const sessionToken = pickString(data, 'session_token', 'sessionToken');
    if (!sessionToken) {
      throw new ApiRequestError('Verify response missing session_token', { body: data });
    }
    return {
      sessionToken,
      applicationId: pickString(data, 'application_id', 'applicationId'),
    };
  } catch (e) {
    throw toApiRequestError(e);
  }
}

/**
 * Submits the Stage 2 audio + form responses. Multipart fields:
 *   - `audio`: WebM/Opus blob from MediaRecorder
 *   - `form_responses`: JSON-stringified candidate answers
 *
 * Note: the API expects field name `form_responses` (controller @ submitAudioController),
 * NOT `form_data`. Auth uses the candidate session JWT, passed explicitly so we
 * don't collide with the recruiter axios interceptor.
 */
export async function submitStage2Audio(
  token: string,
  sessionToken: string,
  audioBlob: Blob,
  formResponses: Stage2FormResponses,
): Promise<Stage2SubmitResponse> {
  const safeToken = token?.trim();
  if (!safeToken) throw new ApiRequestError('Missing Stage 2 token');
  if (!sessionToken?.trim()) {
    throw new ApiRequestError('Missing session token; please verify the OTP first.');
  }
  if (!audioBlob || audioBlob.size === 0) {
    throw new ApiRequestError('Recording is empty. Please re-record before submitting.');
  }

  try {
    const fd = new FormData();
    const ext = audioBlob.type.includes('webm')
      ? 'webm'
      : audioBlob.type.includes('ogg')
        ? 'ogg'
        : 'audio';
    fd.append('audio', audioBlob, `stage2-response.${ext}`);
    fd.append('form_responses', JSON.stringify(formResponses ?? {}));

    const { data } = await multipartApi.post<unknown>(
      `/v1/applications/${encodeURIComponent(safeToken)}/stage2`,
      fd,
      {
        headers: {
          Authorization: `Bearer ${sessionToken.trim()}`,
        },
      },
    );

    if (isRecord(data)) {
      return {
        message: pickString(data, 'message'),
        processingUuid: pickString(data, 'processing_uuid', 'processingUuid'),
      };
    }
    return {};
  } catch (e) {
    if (isAxiosError(e) && e.response?.status === 401) {
      throw new ApiRequestError(
        'Your verification session has expired. Please request a new OTP.',
        { status: 401, body: e.response?.data, cause: e },
      );
    }
    throw toApiRequestError(e);
  }
}
