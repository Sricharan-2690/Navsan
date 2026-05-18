import { api } from '@/shared/api/client';
import { toApiRequestError } from '@/shared/api/errors';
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
