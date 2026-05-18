import {
  DEFAULT_MATCH_THRESHOLD,
  type CreateJobPayload,
  type OnboardingTrainingOption,
} from '@/features/jobs/services/createJobPayload';
import type { Draft, EmploymentType, WorkType } from './draftTypes';

export const KNOWN_SKILLS = [
  'Go',
  'Python',
  'TypeScript',
  'JavaScript',
  'Rust',
  'Java',
  'Postgres',
  'MySQL',
  'Redis',
  'Kafka',
  'AWS',
  'GCP',
  'Azure',
  'Kubernetes',
  'Docker',
  'React',
  'Next.js',
  'Node.js',
  'GraphQL',
  'Distributed systems',
  'Payments',
  'Microservices',
  'Machine learning',
  'LLMs',
];

export const ONBOARDING_OPTIONS: { value: OnboardingTrainingOption; label: string }[] = [
  { value: 'immediate', label: 'Immediate — owns scope on day one' },
  { value: 'short_ramp', label: 'Short ramp — 2–4 weeks of context' },
  { value: 'moderate_ramp', label: 'Moderate ramp — 1–2 months to full ownership' },
  { value: 'full_training', label: 'Full training — structured onboarding' },
];

export const CURRENCY_OPTIONS = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED'];

export const EMPLOYMENT_OPTIONS: EmploymentType[] = ['Full-time', 'Part-time', 'Contract', 'Internship'];
export const WORK_TYPE_OPTIONS: WorkType[] = ['Remote', 'Onsite', 'Hybrid'];

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isoPlusDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function inferYears(seniority: string): number {
  const s = seniority.toLowerCase();
  if (/principal|staff/.test(s)) return 9;
  if (/lead/.test(s)) return 8;
  if (/senior/.test(s)) return 5;
  if (/junior|associate/.test(s)) return 1;
  return 3;
}

export function inferSalary(seniority: string, currency: string): { min: number; max: number } {
  const s = seniority.toLowerCase();
  if (currency === 'INR') {
    if (/principal|staff/.test(s)) return { min: 5500000, max: 8500000 };
    if (/lead/.test(s)) return { min: 4500000, max: 6500000 };
    if (/senior/.test(s)) return { min: 2500000, max: 4500000 };
    if (/junior|associate/.test(s)) return { min: 600000, max: 1200000 };
    return { min: 1200000, max: 2200000 };
  }
  if (/principal|staff/.test(s)) return { min: 180000, max: 260000 };
  if (/lead/.test(s)) return { min: 150000, max: 210000 };
  if (/senior/.test(s)) return { min: 120000, max: 170000 };
  if (/junior|associate/.test(s)) return { min: 60000, max: 90000 };
  return { min: 90000, max: 130000 };
}

export function inferOnboarding(seniority: string): OnboardingTrainingOption {
  const s = seniority.toLowerCase();
  if (/principal|staff|lead|senior/.test(s)) return 'short_ramp';
  if (/junior|associate/.test(s)) return 'full_training';
  return 'moderate_ramp';
}

export function uniqueList(items: string[]): string[] {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

export function clampWeight(value: number): number {
  return Math.min(10, Math.max(1, Math.round(Number.isFinite(value) ? value : 5)));
}

export function clampThreshold(value: number): number {
  return Math.min(100, Math.max(1, Math.round(Number.isFinite(value) ? value : DEFAULT_MATCH_THRESHOLD)));
}

export function dateToIso(value: string, fallback: Date): string {
  if (!value?.trim()) return fallback.toISOString();
  const d = new Date(`${value.trim()}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? fallback.toISOString() : d.toISOString();
}

export function buildDescription(draft: Draft): string {
  const parts = [
    `${draft.title} (${draft.seniority}) — ${draft.department}.`,
    `${draft.workType} · ${draft.employmentType} · ${draft.location}.`,
    `Requires ~${draft.requiredExperienceYears} years of relevant experience.`,
    draft.coreSkills.length ? `Core skills: ${draft.coreSkills.join(', ')}.` : '',
    draft.niceToHave.length ? `Nice to have: ${draft.niceToHave.join(', ')}.` : '',
    draft.description?.trim() ? draft.description.trim() : '',
  ].filter(Boolean);
  return parts.join(' ');
}

function mergedCoreSkills(draft: Draft): string[] {
  if (draft.skillMatching === 'strict') {
    return uniqueList([...draft.coreSkills, ...draft.toolProficiencies, ...draft.softSkills]);
  }
  return uniqueList(draft.flexibleCategories.flatMap((c) => c.skills));
}

function flexibleRequirementsText(draft: Draft): string {
  if (draft.skillMatching !== 'flexible') return '';
  return draft.flexibleCategories
    .filter((c) => c.skills.some((s) => s.trim()))
    .map((c) => `${c.name}: ${uniqueList(c.skills).join(', ')}`)
    .join('\n');
}

export function emptyDraft(): Draft {
  const seniority = 'Mid';
  const currency = 'INR';
  const salary = inferSalary(seniority, currency);
  return {
    title: '',
    department: 'Engineering',
    location: 'Bengaluru',
    workType: 'Onsite',
    employmentType: 'Full-time',
    seniority,
    requiredExperienceYears: inferYears(seniority),
    salaryMin: salary.min,
    salaryMax: salary.max,
    salaryCurrency: currency,
    openingDate: todayIso(),
    closingDate: isoPlusDays(45),
    coreSkills: [],
    niceToHave: [],
    toolProficiencies: [],
    softSkills: [],
    flexibleCategories: [
      { name: 'Frontend', skills: [] },
      { name: 'Backend', skills: [] },
      { name: 'Databases', skills: [] },
      { name: 'Cloud & DevOps', skills: [] },
    ],
    skillMatching: 'flexible',
    evalTechnical: 8,
    evalCommunication: 7,
    evalCulturalFit: 7,
    evalDomain: 6,
    threshold: DEFAULT_MATCH_THRESHOLD,
    disqualifiers: [],
    onboardingTraining: inferOnboarding(seniority),
    stage2Questions: [
      'Walk us through a system you built end-to-end. What were the hardest tradeoffs?',
      'Describe a technical decision you regret. What did you learn?',
      'How do you decide what NOT to build?',
    ],
    description: '',
  };
}


export function draftToPayload(draft: Draft): CreateJobPayload {
  const now = new Date();
  const closingFallback = new Date(now);
  closingFallback.setUTCDate(closingFallback.getUTCDate() + 30);
  const description = buildDescription(draft);
  const requirements =
    draft.skillMatching === 'flexible' ? flexibleRequirementsText(draft) : draft.coreSkills.join(', ');
  const min = Math.max(0, Math.round(draft.salaryMin || 0));
  const max = Math.max(min, Math.round(draft.salaryMax || 0));

  return {
    title: draft.title.trim() || 'Untitled role',
    description,
    requirements,
    department: draft.department.trim() || 'General',
    location: draft.location.trim() || '',
    match_threshold: clampThreshold(draft.threshold),
    stage2_questions: uniqueList(draft.stage2Questions),
    opening_date: dateToIso(draft.openingDate, now),
    closing_date: dateToIso(draft.closingDate, closingFallback),
    work_type: draft.workType,
    employment_type: draft.employmentType,
    required_experience_years: Math.max(0, Math.round(draft.requiredExperienceYears || 0)),
    salary_range: {
      min,
      max,
      currency: (draft.salaryCurrency || 'INR').trim().toUpperCase() || 'INR',
    },
    skill_requirement_level: draft.skillMatching,
    onboarding_training: draft.onboardingTraining,
    core_skills: mergedCoreSkills(draft),
    evaluation_criteria: {
      technical_skills: clampWeight(draft.evalTechnical),
      communication: clampWeight(draft.evalCommunication),
      cultural_fit: clampWeight(draft.evalCulturalFit),
      domain_knowledge: clampWeight(draft.evalDomain),
    },
    red_flags: { custom: uniqueList(draft.disqualifiers), predefined: [] },
    nice_to_have: { custom: uniqueList(draft.niceToHave), predefined: [] },
    candidate_expectation: description.slice(0, 500),
  };
}
