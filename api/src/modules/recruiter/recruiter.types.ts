// Recruiter TypeScript types

export type RecruiterActionType =
  | 'shortlisted'
  | 'technical_interview'
  | 'hr_round'
  | 'offer'
  | 'selected'
  | 'rejected';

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
};

export const VALID_RECRUITER_ACTIONS = Object.keys(ACTION_TO_STATUS) as RecruiterActionType[];

export const ALLOWED_RECRUITER_TRANSITIONS: Record<string, RecruiterActionType[]> = {
  review_ready: ['shortlisted', 'rejected'],
  shortlisted: ['technical_interview', 'rejected'],
  technical_interview: ['hr_round', 'rejected'],
  hr_round: ['offer', 'rejected'],
  offer: ['selected', 'rejected'],
};
