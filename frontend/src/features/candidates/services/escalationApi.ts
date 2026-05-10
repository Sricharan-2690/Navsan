import { api } from '@/shared/api/client';
import { toApiRequestError } from '@/shared/api/errors';

export type EscalationTarget = 'hiring_manager';

export type EscalationPayload = {
  target: EscalationTarget;
  note?: string;
};

/**
 * Sends an escalation event for an application.
 * @TODO Backend endpoint POST /v1/applications/:id/escalate is not yet implemented.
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
