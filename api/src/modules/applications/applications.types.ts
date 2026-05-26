// Applications TypeScript types

export interface ApplicationStatus {
  SUBMITTED: 'submitted';
  SCREENING: 'screening';
  AWAITING_AUDIO: 'awaiting_audio';
  PROCESSING: 'processing';
  REVIEW_READY: 'review_ready';
  SHORTLISTED: 'shortlisted';
  TECHNICAL_INTERVIEW: 'technical_interview';
  HR_ROUND: 'hr_round';
  OFFER: 'offer';
  REJECTED: 'rejected';
  SELECTED: 'selected';
}

export interface ApplicationInput {
  name: string;
  email: string;
  phone?: string;
  job_id: string;
  recaptcha_token: string;
  form_data?: string; // stringified JSON from frontend multipart
}

export interface ApplicationFormData {
  years_of_experience?: number;
  current_role?: string;
  highest_qualification?: string;
  notice_period?: string;
  earliest_start_date?: string;
  expected_ctc?: number;
  current_ctc?: number;
  work_auth_status?: boolean;
  visa_sponsorship_needed?: boolean;
  has_relative?: boolean;
  relative_details?: string;
  has_non_compete?: boolean;
  non_compete_details?: string;
  other_conflict?: boolean;
  other_conflict_details?: string;
  data_processing_consent?: boolean;
  accuracy_declaration?: boolean;
  privacy_notice_seen?: boolean;
  privacy_notice_seen_at?: string;
  skills?: Array<{ skill_name: string; proficiency_level?: string }>;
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
  /** Snapshot of Stage 2 submission payload sent to AI (transcript, form_responses, job_details, etc.). */
  stage2_interview_context?: Record<string, unknown> | null;
  stage: number;
  stage1_score: number | null;
  stage1_diagnostics?: Record<string, unknown> | null;
  recruiter_notes?: string | null;
  submitted_at: string;
  updated_at: string;
  years_of_experience?: number | null;
  current_role?: string | null;
  highest_qualification?: string | null;
  notice_period?: string | null;
  earliest_start_date?: string | null;
  expected_ctc?: number | null;
  current_ctc?: number | null;
  work_auth_status?: boolean | null;
  visa_sponsorship_needed?: boolean | null;
  has_relative?: boolean | null;
  relative_details?: string | null;
  has_non_compete?: boolean | null;
  non_compete_details?: string | null;
  other_conflict?: boolean | null;
  other_conflict_details?: string | null;
  data_processing_consent?: boolean | null;
  accuracy_declaration?: boolean | null;
  privacy_notice_seen?: boolean | null;
  privacy_notice_seen_at?: string | null;
  skills?: Array<{ skill_name: string; proficiency_level?: string }> | null;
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

export interface Stage1Output {
  /** Stage 1 score lives on `applications.stage1_score` per LLD Section 5.1. */
  screening_result: { score: number } | null;
  /** Fields on `candidates` updated from Stage 1 callback `sensitive_data` (location, links). */
  candidates_sensitive_updates: {
    location: unknown;
    links: unknown;
  } | null;
  /** Stage 1-related columns on `applications`. */
  applications_stage1_fields: {
    status: string;
    stage: number;
    stage1_score: number | null;
  };
}

/** Stage 2 persisted output: `ai_reports` + related `ai_agent_results` rows. */
export interface Stage2Output {
  ai_reports: Record<string, unknown>;
  ai_agent_results: Record<string, unknown>[];
}
