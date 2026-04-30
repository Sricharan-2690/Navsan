export type JobStatus = 'draft' | 'open' | 'closed';

export type JobPipelineStage = 'hiring' | 'urgent' | 'interviewing';

export type DepartmentIcon = 'design' | 'engineering' | 'product' | 'data';

export type SalaryRange = {
  min?: number;
  max?: number;
  period?: string;
  currency?: string;
};

export type Job = {
  id: string;
  title: string;
  department: string;
  location: string;
  status: JobStatus;
  createdAt: string;
  pipelineStage: JobPipelineStage;
  descriptionPreview: string;
  candidateCount: number;
  /** Placeholder avatar colors / initials handled in UI if empty */
  avatarUrls: string[];
  departmentIcon: DepartmentIcon;
  description?: string;
  requirements?: string;
  openingDate?: string;
  closingDate?: string;
  workType?: string;
  employmentType?: string;
  requiredExperienceYears?: string;
  salaryRange?: SalaryRange;
  matchThreshold?: number;
  coreSkills?: string[];
  appliedCount?: number;
  evaluatedCount?: number;
  pendingCandidatesCount?: number;
};

/** POST /v1/jobs — snake_case keys as returned/stored by the API */
export type CreateJobApiPayload = {
  title: string;
  description: string;
  requirements: string | null;
  department: string;
  location: string | null;
  match_threshold: number;
  opening_date: string;
  closing_date: string;
  work_type: string;
  employment_type: string;
  required_experience_years: string;
  salary_range: {
    min: number;
    max: number;
    currency: string;
    period?: string;
  };
  skill_requirement_level: string;
  onboarding_training: string;
  core_skills: string[];
  evaluation_criteria: {
    cultural_fit: number;
    communication: number;
    technical_skills: number;
    domain_knowledge: number;
  };
  red_flags: {
    custom: string[];
    predefined: string[];
  };
  nice_to_have: {
    custom: string[];
    predefined: string[];
  };
  candidate_expectation: string;
};

export type SkillMatchingMode = 'strict' | 'flexible';

/**
 * `onboarding_training` sent to the API. Maps UI cards on Candidate profile.
 */
export type OnboardingTrainingOption =
  | 'immediate'
  | 'short_ramp'
  | 'moderate_ramp'
  | 'full_training';

/** Minimal wizard shape for mapping into CreateJobApiPayload */
export type CreateJobWizardSnapshot = {
  jobTitle: string;
  department: string;
  workType: string;
  employmentType: string;
  requiredExperienceYears: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  openingDate: string;
  closingDate: string;
  /** Step 2 — skill match strictness (drives step 3 UI and API `skill_requirement_level`) */
  skillMatching: SkillMatchingMode;
  /** Step 2 — onboarding / ramp before real work (API `onboarding_training`) */
  onboardingTraining: OnboardingTrainingOption;
  mustHaveSkills: string[];
  toolProficiencies: string[];
  softSkills: string[];
  /** Flexible mode — categories with associated skills */
  flexibleCategories: { name: string; skills: string[] }[];
  /** Step 4 — importance weights 1–10 for each dimension */
  evalWeightTechnical: number;
  evalWeightCommunication: number;
  evalWeightCulturalFit: number;
  evalWeightDomain: number;
  disqualifiers: string[];
  niceToHaves: string[];
};
