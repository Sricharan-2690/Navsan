import type { OnboardingTrainingOption, SkillMatchingMode } from '@/features/jobs/services/createJobPayload';

export type EmploymentType = 'Full-time' | 'Part-time' | 'Contract' | 'Internship';
export type WorkType = 'Remote' | 'Onsite' | 'Hybrid';

export type FlexibleCategory = { name: string; skills: string[] };

/** Max characters for a flexible skill bucket label (serialized into job `requirements`). */
export const FLEXIBLE_CATEGORY_NAME_MAX_LENGTH = 50;

export type Draft = {
  title: string;
  department: string;
  location: string;
  workType: WorkType;
  employmentType: EmploymentType;
  seniority: string;
  requiredExperienceYears: number;
  salaryMin: number;
  salaryMax: number;
  salaryCurrency: string;
  openingDate: string;
  closingDate: string;
  coreSkills: string[];
  niceToHave: string[];
  toolProficiencies: string[];
  softSkills: string[];
  flexibleCategories: FlexibleCategory[];
  skillMatching: SkillMatchingMode;
  evalTechnical: number;
  evalCommunication: number;
  evalCulturalFit: number;
  evalDomain: number;
  threshold: number;
  disqualifiers: string[];
  onboardingTraining: OnboardingTrainingOption;
  stage2Questions: string[];
  description: string;
};
