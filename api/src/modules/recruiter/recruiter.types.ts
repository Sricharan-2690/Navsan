// Recruiter TypeScript types

export type RecruiterActionType = 'shortlisted' | 'rejected' | 'next_stage' | 'selected';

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
  rejected: 'rejected',
  next_stage: 'next_stage',
  selected: 'selected',
};
