// Recruiter TypeScript types

export type RecruiterActionType =
  | 'shortlisted'
  | 'technical_interview'
  | 'hr_round'
  | 'offer'
  | 'selected'
  | 'rejected'
  | 'escalate_to_hm'
  | 'hm_approve'
  | 'hm_reject';

export interface RecruiterActionInput {
  action: RecruiterActionType;
  reason?: string;
}

export interface RecruiterAction {
  id: string;
  application_id: string;
  user_id: string;
  action: RecruiterActionType;
  reason: string | null;
  previous_status: string | null;
  new_status: string | null;
  created_at: string;
}

export const ACTION_TO_STATUS: Record<RecruiterActionType, string> = {
  shortlisted: 'shortlisted',
  technical_interview: 'technical_interview',
  hr_round: 'hr_round',
  offer: 'offer',
  selected: 'selected',
  rejected: 'rejected',
  escalate_to_hm: 'review_ready',
  hm_approve: 'shortlisted',
  hm_reject: 'rejected',
};

export const VALID_RECRUITER_ACTIONS = Object.keys(ACTION_TO_STATUS) as RecruiterActionType[];

export const ALLOWED_RECRUITER_TRANSITIONS: Record<string, RecruiterActionType[]> = {
  screening: ['rejected', 'escalate_to_hm'],
  awaiting_audio: ['rejected', 'escalate_to_hm', 'hm_approve', 'hm_reject'],
  processing: ['rejected', 'escalate_to_hm', 'hm_approve', 'hm_reject'],
  review_ready: ['shortlisted', 'rejected', 'escalate_to_hm', 'hm_approve', 'hm_reject'],
  shortlisted: ['technical_interview', 'rejected'],
  technical_interview: ['hr_round', 'rejected'],
  hr_round: ['offer', 'rejected'],
  offer: ['selected', 'rejected'],
};
