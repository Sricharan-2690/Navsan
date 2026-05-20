import axios from 'axios';
import { api } from '@/shared/api/client';
import { ApiRequestError, toApiRequestError } from '@/shared/api/errors';
import { getResumeErrorMessage, looksLikeAzureXml } from '@/shared/lib/resume-errors';
import { isRecord, pickString } from '@/shared/lib/record';
import type { ApplicationReport, CandidateSummary, RecruiterAction } from '@/shared/types/domain';
import {
  normalizeApplicationReport,
  normalizeCandidateSummary,
  normalizeCandidatesResponse,
} from '@/features/candidates/services/candidateNormalizers';

export function buildRecruiterActionRequest(action: RecruiterAction): RecruiterAction {
  return {
    action: action.action,
    reason: action.reason?.trim() || undefined,
  };
}

export async function fetchCandidates(): Promise<CandidateSummary[]> {
  try {
    const { data } = await api.get<unknown>('/v1/candidates');
    return normalizeCandidatesResponse(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function fetchCandidate(candidateId: string): Promise<CandidateSummary> {
  try {
    const { data } = await api.get<unknown>(`/v1/candidates/${encodeURIComponent(candidateId)}`);
    return normalizeCandidateSummary(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function fetchApplicationReport(applicationId: string): Promise<ApplicationReport> {
  try {
    const { data } = await api.get<unknown>(`/v1/applications/${encodeURIComponent(applicationId)}`);
    return normalizeApplicationReport(data);
  } catch (error) {
    throw toApiRequestError(error);
  }
}

async function parseResumeErrorResponse(data: unknown, status?: number): Promise<ApiRequestError> {
  if (data instanceof Blob) {
    const text = await data.text();
    if (looksLikeAzureXml(text)) {
      return new ApiRequestError(getResumeErrorMessage('RESUME_NOT_FOUND'), {
        status,
        body: text,
        code: 'RESUME_NOT_FOUND',
      });
    }
    try {
      const json = JSON.parse(text) as unknown;
      if (isRecord(json)) {
        const code = pickString(json, 'code');
        const apiMessage = pickString(json, 'error', 'message');
        return new ApiRequestError(getResumeErrorMessage(code, apiMessage), { status, body: json, code });
      }
    } catch {
      // fall through
    }
  }
  if (isRecord(data)) {
    const code = pickString(data, 'code');
    const apiMessage = pickString(data, 'error', 'message');
    return new ApiRequestError(getResumeErrorMessage(code, apiMessage), { status, body: data, code });
  }
  return new ApiRequestError(getResumeErrorMessage(), { status, body: data });
}

export async function fetchApplicationResume(applicationId: string): Promise<Blob> {
  try {
    const response = await api.get<Blob>(`/v1/applications/${encodeURIComponent(applicationId)}/resume`, {
      responseType: 'blob',
    });
    const contentType = String(response.headers['content-type'] ?? '');
    if (contentType.includes('application/json') || contentType.includes('text/xml')) {
      throw await parseResumeErrorResponse(response.data, response.status);
    }
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data) {
      throw await parseResumeErrorResponse(error.response.data, error.response.status);
    }
    if (error instanceof ApiRequestError) throw error;
    throw toApiRequestError(error);
  }
}

export async function postRecruiterAction(applicationId: string, action: RecruiterAction): Promise<void> {
  try {
    await api.post(`/v1/applications/${encodeURIComponent(applicationId)}/actions`, buildRecruiterActionRequest(action));
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function patchApplicationNotes(applicationId: string, notes: string): Promise<void> {
  try {
    await api.patch(`/v1/applications/${encodeURIComponent(applicationId)}/notes`, { notes });
  } catch (error) {
    throw toApiRequestError(error);
  }
}
