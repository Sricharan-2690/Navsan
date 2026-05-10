import type { RecruiterActionType } from '@/shared/types/domain';
import type { EscalationTarget } from '@/features/candidates/services/escalationApi';

export type ActionVariant = 'primary' | 'secondary' | 'danger' | 'neutral';

export type DecisionAction = {
  type: RecruiterActionType;
  label: string;
  variant: ActionVariant;
  hotkey?: string;
};

export type EscalationAction = {
  type: EscalationTarget;
  label: string;
  hotkey?: string;
};

export function availableEscalations(status?: string | null): EscalationAction[] {
  const value = String(status ?? '').toLowerCase();
  if (value === 'review_ready') {
    return [{ type: 'hiring_manager', label: 'Send to hiring manager', hotkey: 'm' }];
  }
  return [];
}

const REJECT: DecisionAction = {
  type: 'rejected',
  label: 'Reject',
  variant: 'danger',
  hotkey: 'r',
};

export function availableActions(status?: string | null): DecisionAction[] {
  const value = String(status ?? '').toLowerCase();
  if (value === 'review_ready') {
    return [
      { type: 'shortlisted', label: 'Shortlist', variant: 'secondary', hotkey: 's' },
      { type: 'technical_interview', label: 'Technical interview', variant: 'primary', hotkey: 'e' },
      REJECT,
    ];
  }
  if (value === 'shortlisted') {
    return [
      { type: 'technical_interview', label: 'Technical interview', variant: 'primary', hotkey: 'e' },
      REJECT,
    ];
  }
  if (value === 'technical_interview' || value === 'next_stage') {
    return [
      { type: 'hr_round', label: 'HR round', variant: 'primary', hotkey: 'h' },
      REJECT,
    ];
  }
  if (value === 'hr_round') {
    return [
      { type: 'offer', label: 'Move to offer', variant: 'primary', hotkey: 'o' },
      REJECT,
    ];
  }
  if (value === 'offer') {
    return [
      { type: 'selected', label: 'Mark selected', variant: 'primary', hotkey: 'a' },
      REJECT,
    ];
  }
  return [];
}
