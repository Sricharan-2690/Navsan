import { api } from '@/shared/api/client';
import { toApiRequestError } from '@/shared/api/errors';

export type EscalationTarget = 'hiring_manager';

export type EscalationPayload = {
  target: EscalationTarget;
  note?: string;
};

/**
 * Sends an escalation event for an application.
 */
export async function postEscalation(applicationId: string, payload: EscalationPayload): Promise<void> {
  try {
    await api.post(`/v1/applications/${encodeURIComponent(applicationId)}/escalate`, {
      target: payload.target,
      note: payload.note?.trim() || undefined,
    });
  } catch (error) {
    throw toApiRequestError(error);
  }
}
