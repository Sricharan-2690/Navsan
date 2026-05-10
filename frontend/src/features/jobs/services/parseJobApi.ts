import { api } from '@/shared/api/client';
import { toApiRequestError } from '@/shared/api/errors';
import {
  DEFAULT_MATCH_THRESHOLD,
  type OnboardingTrainingOption,
} from '@/features/jobs/services/createJobPayload';
import { emptyDraft, todayIso, isoPlusDays } from '@/features/jobs/createjob/draftHelpers';
import type { Draft, EmploymentType, WorkType } from '@/features/jobs/createjob/draftTypes';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ParsedJob = {
  title?: string;
  department?: string;
  location?: string;
  work_type?: string;
  employment_type?: string;
  seniority?: string;
  required_experience_years?: number;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string;
  core_skills?: string[];
  nice_to_have?: string[];
  tool_proficiencies?: string[];
  soft_skills?: string[];
  disqualifiers?: string[];
  onboarding_training?: string;
  description?: string;
  stage2_questions?: string[];
  confidence?: Partial<Record<'title' | 'salary' | 'experience' | 'skills' | 'location', ConfidenceLevel>>;
};

export type ParseJobResponse = {
  parsed: ParsedJob;
  metadata: Record<string, unknown>;
};

const VALID_WORK_TYPES: WorkType[] = ['Remote', 'Onsite', 'Hybrid'];
const VALID_EMPLOYMENT_TYPES: EmploymentType[] = ['Full-time', 'Part-time', 'Contract', 'Internship'];
const VALID_ONBOARDING: OnboardingTrainingOption[] = [
  'immediate',
  'short_ramp',
  'moderate_ramp',
  'full_training',
];

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase();
  for (const candidate of allowed) {
    if (candidate.toLowerCase() === normalized) return candidate;
  }
  return fallback;
}

function dedupedStrings(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of input) {
    const s = typeof v === 'string' ? v.trim() : '';
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

export function parsedToDraft(parsed: ParsedJob): Draft {
  const base = emptyDraft();
  const coreSkills = dedupedStrings(parsed.core_skills);
  const niceToHave = dedupedStrings(parsed.nice_to_have);
  const tools = dedupedStrings(parsed.tool_proficiencies);
  const soft = dedupedStrings(parsed.soft_skills);
  const disqualifiers = dedupedStrings(parsed.disqualifiers);
  const stage2 = dedupedStrings(parsed.stage2_questions);

  return {
    ...base,
    title: parsed.title?.trim() || base.title,
    department: parsed.department?.trim() || base.department,
    location: parsed.location?.trim() || base.location,
    workType: pickEnum(parsed.work_type, VALID_WORK_TYPES, base.workType),
    employmentType: pickEnum(parsed.employment_type, VALID_EMPLOYMENT_TYPES, base.employmentType),
    seniority: parsed.seniority?.trim() || base.seniority,
    requiredExperienceYears:
      typeof parsed.required_experience_years === 'number' && parsed.required_experience_years >= 0
        ? Math.round(parsed.required_experience_years)
        : base.requiredExperienceYears,
    salaryMin:
      typeof parsed.salary_min === 'number' && parsed.salary_min > 0 ? Math.round(parsed.salary_min) : 0,
    salaryMax:
      typeof parsed.salary_max === 'number' && parsed.salary_max > 0 ? Math.round(parsed.salary_max) : 0,
    salaryCurrency: parsed.salary_currency?.trim() || base.salaryCurrency,
    openingDate: todayIso(),
    closingDate: isoPlusDays(45),
    coreSkills: coreSkills.length > 0 ? coreSkills : base.coreSkills,
    niceToHave,
    toolProficiencies: tools,
    softSkills: soft,
    flexibleCategories: base.flexibleCategories,
    skillMatching: base.skillMatching,
    threshold: base.threshold ?? DEFAULT_MATCH_THRESHOLD,
    disqualifiers,
    onboardingTraining: pickEnum(parsed.onboarding_training, VALID_ONBOARDING, base.onboardingTraining),
    stage2Questions: stage2.length > 0 ? stage2 : base.stage2Questions,
    description: parsed.description?.trim() || base.description,
  };
}

export async function parseJobFromText(text: string): Promise<ParsedJob> {
  try {
    const { data } = await api.post<ParseJobResponse>('/v1/jobs/parse', { text });
    return data.parsed;
  } catch (error) {
    throw toApiRequestError(error);
  }
}

export async function parseJobFromFile(file: File): Promise<ParsedJob> {
  const fd = new FormData();
  fd.append('file', file, file.name);
  try {
    const { data } = await api.post<ParseJobResponse>('/v1/jobs/parse', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.parsed;
  } catch (error) {
    throw toApiRequestError(error);
  }
}
