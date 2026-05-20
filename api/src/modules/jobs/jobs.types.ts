// Jobs TypeScript types.
//
// Per LLD Section 2.3 hybrid model: 6 scalar columns are query targets
// (filter / sort / range / auto-close), 7 fields live inside `job_metadata`
// JSONB (display / AI-input only). The wire shape stays flat for backward
// compatibility — `formatJobResponse` un-nests `job_metadata` onto the top
// level of the response, and `JobInput` is also flat at the boundary.
// Service-layer code is the only place that needs to know about the JSONB.

export interface JobMetadata {
  salary_range?: { min: number; max: number; currency: string };
  core_skills?: string[];
  evaluation_criteria?: { [key: string]: number };
  red_flags?: { predefined: string[]; custom: string[] };
  nice_to_have?: { predefined: string[]; custom: string[] };
  onboarding_training?: string;
  candidate_expectation?: string;
}

/** Fields the service unpacks from `JobInput` into the `job_metadata` JSONB. */
export const JOB_METADATA_FIELDS = [
  'salary_range',
  'core_skills',
  'evaluation_criteria',
  'red_flags',
  'nice_to_have',
  'onboarding_training',
  'candidate_expectation',
] as const satisfies ReadonlyArray<keyof JobMetadata>;

export interface JobInput {
  title: string;
  description: string;
  requirements?: string;
  department?: string;
  location?: string;
  match_threshold?: number;
  stage2_questions?: string[] | null;
  hiring_manager_id?: string;
  // Scalar columns
  opening_date?: string;
  closing_date?: string;
  work_type?: string;
  employment_type?: string;
  required_experience_years?: number;
  skill_requirement_level?: string;
  // Stored inside job_metadata JSONB; flat at the wire boundary.
  salary_range?: { min: number; max: number; currency: string };
  core_skills?: string[];
  evaluation_criteria?: { [key: string]: number };
  red_flags?: { predefined: string[]; custom: string[] };
  nice_to_have?: { predefined: string[]; custom: string[] };
  onboarding_training?: string;
  candidate_expectation?: string;
}

export interface JobPostingInput {
  job_posting: {
    role_overview: {
      job_title: string;
      department_team?: string;
      work_type?: string;
      employment_type?: string;
      required_experience_years?: number;
      salary_range?: { min: number; max: number; currency: string };
      opening_date?: string;
      closing_date?: string;
    };
    skill_requirement_level?: string;
    onboarding_training?: string;
    core_skills?: string[];
    evaluation_criteria?: { [key: string]: number };
    red_flags?: { predefined: string[]; custom: string[] };
    nice_to_have?: { predefined: string[]; custom: string[] };
    candidate_expectation?: string;
    match_threshold?: number;
  };
}

export interface JobUpdateInput {
  title?: string;
  description?: string;
  requirements?: string;
  department?: string;
  location?: string;
  status?: 'active' | 'paused' | 'closed';
  match_threshold?: number;
  stage2_questions?: string[] | null;
  hiring_manager_id?: string;
  opening_date?: string;
  closing_date?: string;
  work_type?: string;
  employment_type?: string;
  required_experience_years?: number;
  skill_requirement_level?: string;
  // Same flat surface as JobInput; the service merges into job_metadata.
  salary_range?: { min: number; max: number; currency: string };
  core_skills?: string[];
  evaluation_criteria?: { [key: string]: number };
  red_flags?: { predefined: string[]; custom: string[] };
  nice_to_have?: { predefined: string[]; custom: string[] };
  onboarding_training?: string;
  candidate_expectation?: string;
}

/**
 * Storage shape returned from the service. The 7 metadata fields live inside
 * `job_metadata`; for backward compatibility, `formatJobResponse` also exposes
 * each one at the top level of the API response.
 */
export interface Job {
  id: string;
  title: string;
  description: string;
  requirements: string | null;
  department: string | null;
  location: string | null;
  status: string;
  match_threshold: number;
  created_by: string | null;
  hiring_manager_id: string | null;
  created_at: string;
  opening_date: string;
  closing_date: string | null;
  work_type: string | null;
  employment_type: string | null;
  required_experience_years: number | null;
  skill_requirement_level: string | null;
  job_metadata: JobMetadata;
  updated_at: string;
  applied_count?: number;
  evaluated_count?: number;
  pending_candidates_count?: number;
}

export interface JobCandidate {
  application_id: string;
  candidate_id: string;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  stage: number;
  stage1_score: number | null;
  resume_blob_url: string | null;
  audio_blob_url: string | null;
  applied_at: string;
  overall_score?: number | null;
  score_breakdown?: Record<string, any> | null;
}
