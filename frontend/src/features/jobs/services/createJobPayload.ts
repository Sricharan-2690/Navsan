export type SkillMatchingMode = 'strict' | 'flexible';

export type OnboardingTrainingOption =
  | 'immediate'
  | 'short_ramp'
  | 'moderate_ramp'
  | 'full_training';

export type CreateJobWizardSnapshot = {
  jobTitle: string;
  department: string;
  workType: 'Remote' | 'Onsite' | 'Hybrid';
  employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Internship';
  requiredExperienceYears: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  openingDate: string;
  closingDate: string;
  skillMatching: SkillMatchingMode;
  onboardingTraining: OnboardingTrainingOption;
  mustHaveSkills: string[];
  toolProficiencies: string[];
  softSkills: string[];
  flexibleCategories: { name: string; skills: string[] }[];
  evalWeightTechnical: number;
  evalWeightCommunication: number;
  evalWeightCulturalFit: number;
  evalWeightDomain: number;
  matchThreshold: number;
  disqualifiers: string[];
  niceToHaves: string[];
};

export type CreateJobPayload = {
  title: string;
  description: string;
  requirements: string;
  department: string;
  location: string;
  match_threshold: number;
  stage2_questions?: string[];
  opening_date: string;
  closing_date: string;
  work_type: string;
  employment_type: string;
  required_experience_years: number;
  salary_range: {
    min: number;
    max: number;
    currency: string;
  };
  skill_requirement_level: string;
  onboarding_training: string;
  core_skills: string[];
  evaluation_criteria: {
    technical_skills: number;
    communication: number;
    cultural_fit: number;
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

export const DEFAULT_MATCH_THRESHOLD = 75;

export const INITIAL_CREATE_JOB_FORM: CreateJobWizardSnapshot = {
  jobTitle: '',
  department: '',
  workType: 'Hybrid',
  employmentType: 'Full-time',
  requiredExperienceYears: '',
  salaryMin: '',
  salaryMax: '',
  salaryCurrency: 'INR',
  openingDate: '',
  closingDate: '',
  skillMatching: 'flexible',
  onboardingTraining: 'immediate',
  mustHaveSkills: [],
  toolProficiencies: [],
  softSkills: [],
  flexibleCategories: [
    { name: 'Frontend', skills: [] },
    { name: 'Backend', skills: [] },
    { name: 'Databases', skills: [] },
    { name: 'Cloud & DevOps', skills: [] },
  ],
  evalWeightTechnical: 8,
  evalWeightCommunication: 7,
  evalWeightCulturalFit: 8,
  evalWeightDomain: 5,
  matchThreshold: DEFAULT_MATCH_THRESHOLD,
  disqualifiers: [''],
  niceToHaves: [''],
};

function htmlToPlainText(html: string): string {
  if (!html?.trim()) return '';
  if (typeof document !== 'undefined') {
    const element = document.createElement('div');
    element.innerHTML = html;
    return (element.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function dateInputToIsoUtc(dateStr: string, fallback: Date): string {
  if (!dateStr?.trim()) return fallback.toISOString();
  const date = new Date(`${dateStr.trim()}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? fallback.toISOString() : date.toISOString();
}

function formatRequiredExperienceYears(raw: string): number {
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, parsed);
}

function clampWeight(value: number): number {
  return Math.min(10, Math.max(1, Math.round(Number.isFinite(value) ? value : 5)));
}

function clampThreshold(value: number): number {
  return Math.min(100, Math.max(1, Math.round(Number.isFinite(value) ? value : DEFAULT_MATCH_THRESHOLD)));
}

function uniqueSkillList(items: string[]): string[] {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

export function mergeCoreSkills(form: CreateJobWizardSnapshot): string[] {
  if (form.skillMatching === 'strict') {
    return uniqueSkillList([
      ...form.mustHaveSkills,
      ...form.toolProficiencies,
      ...form.softSkills,
    ]);
  }
  return uniqueSkillList(form.flexibleCategories.flatMap((category) => category.skills));
}

function skillCategoryLines(form: CreateJobWizardSnapshot): string | null {
  if (form.skillMatching !== 'flexible') return null;
  const lines = form.flexibleCategories
    .filter((category) => category.skills.some((skill) => skill.trim()))
    .map((category) => `${category.name}: ${uniqueSkillList(category.skills).join(', ')}`);
  return lines.length ? lines.join('\n') : null;
}

export function buildCreateJobPayload(
  form: CreateJobWizardSnapshot,
  descriptionHtml: string,
): CreateJobPayload {
  const now = new Date();
  const closingFallback = new Date(now);
  closingFallback.setUTCDate(closingFallback.getUTCDate() + 30);

  const description =
    htmlToPlainText(descriptionHtml) ||
    `${form.jobTitle || 'Role'} details to be finalized.`;

  const minRaw = Number.parseFloat(form.salaryMin);
  const maxRaw = Number.parseFloat(form.salaryMax);
  const min = Number.isFinite(minRaw) ? minRaw : 0;
  const max = Number.isFinite(maxRaw) ? maxRaw : min;
  const requirements = skillCategoryLines(form);

  return {
    title: form.jobTitle.trim() || 'Untitled role',
    description,
    requirements: requirements ?? '',
    department: form.department.trim() || 'General',
    location: '',
    match_threshold: clampThreshold(form.matchThreshold),
    opening_date: dateInputToIsoUtc(form.openingDate, now),
    closing_date: dateInputToIsoUtc(form.closingDate, closingFallback),
    work_type: form.workType,
    employment_type: form.employmentType,
    required_experience_years: formatRequiredExperienceYears(form.requiredExperienceYears),
    salary_range: {
      min,
      max: Math.max(max, min),
      currency: (form.salaryCurrency || 'INR').trim().toUpperCase() || 'INR',
    },
    skill_requirement_level: form.skillMatching,
    onboarding_training: form.onboardingTraining,
    core_skills: mergeCoreSkills(form),
    evaluation_criteria: {
      technical_skills: clampWeight(form.evalWeightTechnical),
      communication: clampWeight(form.evalWeightCommunication),
      cultural_fit: clampWeight(form.evalWeightCulturalFit),
      domain_knowledge: clampWeight(form.evalWeightDomain),
    },
    red_flags: {
      custom: uniqueSkillList(form.disqualifiers),
      predefined: [],
    },
    nice_to_have: {
      custom: uniqueSkillList(form.niceToHaves),
      predefined: [],
    },
    candidate_expectation: description.slice(0, 500),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function listItems(items: string[]): string {
  const clean = uniqueSkillList(items);
  return clean.length ? clean.map((item) => `<li>${escapeHtml(item)}</li>`).join('') : '<li>Not specified</li>';
}

function commaList(items: string[]): string {
  const clean = uniqueSkillList(items);
  return clean.length ? clean.map(escapeHtml).join(', ') : 'Not specified';
}

export function buildDraftJobDescriptionHtml(form: CreateJobWizardSnapshot): string {
  const onboardingLabel: Record<OnboardingTrainingOption, string> = {
    immediate: 'Immediate contribution expected',
    short_ramp: 'Short ramp-up with team context',
    moderate_ramp: 'Moderate ramp-up before full ownership',
    full_training: 'Structured onboarding and training',
  };

  const skills =
    form.skillMatching === 'strict'
      ? `<h3>Core skills</h3><p>${commaList(form.mustHaveSkills)}</p><h3>Tools and soft skills</h3><p>${commaList([
          ...form.toolProficiencies,
          ...form.softSkills,
        ])}</p>`
      : `<h3>Skill areas</h3>${form.flexibleCategories
          .filter((category) => category.skills.length > 0)
          .map((category) => `<p><strong>${escapeHtml(category.name)}:</strong> ${commaList(category.skills)}</p>`)
          .join('') || '<p>Not specified</p>'}`;

  return `
<h2>${escapeHtml(form.jobTitle || 'Role title')}</h2>
<p><strong>Department:</strong> ${escapeHtml(form.department || 'General')}</p>
<p><strong>Work arrangement:</strong> ${escapeHtml(form.workType)} · <strong>Employment:</strong> ${escapeHtml(form.employmentType)}</p>
<p><strong>Experience:</strong> ${escapeHtml(form.requiredExperienceYears || '0')} years · <strong>Compensation:</strong> ${escapeHtml(form.salaryMin || '0')} - ${escapeHtml(form.salaryMax || '0')} ${escapeHtml(form.salaryCurrency || 'INR')}</p>
<p><strong>Opening:</strong> ${escapeHtml(form.openingDate || 'Not set')} · <strong>Closing:</strong> ${escapeHtml(form.closingDate || 'Not set')}</p>
<h3>Hiring profile</h3>
<p>${form.skillMatching === 'strict' ? 'Specific role-critical skills are prioritized.' : 'Adjacent and transferable skills are considered.'} ${escapeHtml(onboardingLabel[form.onboardingTraining])}.</p>
${skills}
<h3>Evaluation focus</h3>
<p><strong>Stage 1 progression threshold:</strong> ${clampThreshold(form.matchThreshold)}%</p>
<p>Technical ${form.evalWeightTechnical}/10 · Communication ${form.evalWeightCommunication}/10 · Team fit ${form.evalWeightCulturalFit}/10 · Growth trajectory ${form.evalWeightDomain}/10</p>
<h3>Signals to review carefully</h3>
<ul>${listItems(form.disqualifiers)}</ul>
<h3>Helpful extras</h3>
<ul>${listItems(form.niceToHaves)}</ul>
  `.trim();
}
