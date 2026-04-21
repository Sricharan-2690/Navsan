// Applications TypeScript types

export interface ApplicationStatus {
  SUBMITTED: 'submitted';
  SCREENING: 'screening';
  AWAITING_AUDIO: 'awaiting_audio';
  PROCESSING: 'processing';
  REVIEW_READY: 'review_ready';
  SHORTLISTED: 'shortlisted';
  REJECTED: 'rejected';
  NEXT_STAGE: 'next_stage';
  SELECTED: 'selected';
}

export interface ApplicationInput {
  name: string;
  email: string;
  phone?: string;
  job_id: string;
  recaptcha_token: string;
}

export interface AudioSubmissionInput {
  form_responses?: Record<string, unknown>;
}

export interface Application {
  id: string;
  candidate_id: string;
  job_id: string;
  status: string;
  resume_blob_url: string | null;
  audio_blob_url: string | null;
  form_data: Record<string, unknown> | null;
  stage: number;
  stage1_score: number | null;
  submitted_at: string;
  updated_at: string;
}

export interface Stage1CallbackInput {
  application_id: string;
  stage: 1;
  score: number;
  reasoning: string;
}

export interface Stage2CallbackInput {
  processing_uuid: string;
  stage: 2;
  overall_score: number;
  confidence: number;
  agent_results: AgentResult[];
}

export interface AgentResult {
  agent_name: string;
  agent_version?: string;
  score: number;
  result: Record<string, unknown>;
  processing_time_ms?: number;
}
