import { api } from '@/services/api';
import { ApiRequestError, isRecord, toApiRequestError } from '@/services/apiError';

/**
 * Public, rate-limited status endpoint:
 *   GET /v1/applications/:id/status  → { status, stage, stage1_score }
 * Used by the candidate-facing confirmation page after Stage 2 submission.
 */

export type ApplicationStatusValue =
  | 'awaiting_audio'
  | 'screening'
  | 'processing'
  | 'review_ready'
  | 'rejected'
  | 'screening_failed'
  | 'hired'
  | (string & {});

export type ApplicationStatus = {
  status: ApplicationStatusValue;
  stage?: number;
  stage1Score?: number | null;
};

function pickString(r: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
}

function pickNumber(r: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return undefined;
}

export async function fetchApplicationStatus(id: string): Promise<ApplicationStatus> {
  const safeId = id?.trim();
  if (!safeId) {
    throw new ApiRequestError('Missing application id');
  }
  try {
    const { data } = await api.get<unknown>(
      `/v1/applications/${encodeURIComponent(safeId)}/status`,
    );
    if (!isRecord(data)) {
      throw new ApiRequestError('Status response was not an object');
    }
    const status = pickString(data, 'status') ?? 'unknown';
    const stage = pickNumber(data, 'stage');
    const numericScore = pickNumber(data, 'stage1_score', 'stage1Score');
    let stage1Score: number | null | undefined = numericScore;
    if (numericScore === undefined && data.stage1_score === null) {
      stage1Score = null;
    }
    return {
      status: status as ApplicationStatusValue,
      stage,
      stage1Score,
    };
  } catch (e) {
    throw toApiRequestError(e);
  }
}
