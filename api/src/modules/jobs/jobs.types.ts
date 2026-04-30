// Jobs TypeScript types

export interface JobInput {
  title: string;
  description: string;
  requirements?: string;
  department?: string;
  location?: string;
  match_threshold?: number;
  opening_date?: string;
  closing_date?: string;
  work_type?: string;
  employment_type?: string;
  required_experience_years?: number;
  salary_range?: { min: number; max: number; currency: string };
  skill_requirement_level?: string;
  onboarding_training?: string;
  core_skills?: string[];
  evaluation_criteria?: { [key: string]: number };
  red_flags?: { predefined: string[]; custom: string[] };
  nice_to_have?: { predefined: string[]; custom: string[] };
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
  opening_date?: string;
  closing_date?: string;
  work_type?: string;
  employment_type?: string;
  required_experience_years?: number;
  salary_range?: { min: number; max: number; currency: string };
  skill_requirement_level?: string;
  onboarding_training?: string;
  core_skills?: string[];
  evaluation_criteria?: { [key: string]: number };
  red_flags?: { predefined: string[]; custom: string[] };
  nice_to_have?: { predefined: string[]; custom: string[] };
  candidate_expectation?: string;
}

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
  created_at: string;
  opening_date: string;
  closing_date: string | null;
  work_type: string | null;
  employment_type: string | null;
  required_experience_years: number | null;
  salary_range: any;
  skill_requirement_level: string | null;
  onboarding_training: string | null;
  core_skills: any;
  evaluation_criteria: any;
  red_flags: any;
  nice_to_have: any;
  candidate_expectation: string | null;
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
