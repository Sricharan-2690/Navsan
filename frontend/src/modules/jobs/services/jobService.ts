import { api } from '@/services/api';
import { ApiRequestError, isRecord, toApiRequestError } from '@/services/apiError';
import type {
  CreateJobApiPayload,
  CreateJobWizardSnapshot,
  DepartmentIcon,
  Job,
  JobPipelineStage,
  JobStatus,
} from '@/modules/jobs/types';
import type { JobApplicant } from '@/modules/candidates/types';
import { asArray } from '@/shared/utils/asArray';

function pickString(r: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
}

function pickNumber(r: Record<string, unknown>, key: string): number | undefined {
  const v = r[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return undefined;
}

function pickId(r: Record<string, unknown>): string {
  const id = r.id;
  if (typeof id === 'string' && id.length > 0) return id;
  if (typeof id === 'number' && Number.isFinite(id)) return String(id);
  return '';
}

function normalizeJob(raw: unknown): Job {
  if (!isRecord(raw)) {
    throw new ApiRequestError('Invalid job: expected an object');
  }
  const id = pickId(raw);
  const title = pickString(raw, 'title') ?? 'Untitled';
  if (!id) {
    throw new ApiRequestError('Invalid job: missing id');
  }

  let mappedStatus: JobStatus = 'draft';
  const st = pickString(raw, 'status');
  if (st === 'active' || st === 'open') mappedStatus = 'open';
  else if (st === 'inactive' || st === 'archived' || st === 'closed') mappedStatus = 'closed';
  else if (st === 'draft') mappedStatus = 'draft';

  const pipelineRaw = raw.pipelineStage ?? raw.pipeline_stage;
  const pipelineStage: JobPipelineStage =
    pipelineRaw === 'urgent' || pipelineRaw === 'interviewing' || pipelineRaw === 'hiring'
      ? pipelineRaw
      : 'hiring';

  const deptIconRaw = raw.departmentIcon ?? raw.department_icon;
  const departmentIcon: DepartmentIcon =
    deptIconRaw === 'design' ||
    deptIconRaw === 'engineering' ||
    deptIconRaw === 'product' ||
    deptIconRaw === 'data'
      ? deptIconRaw
      : 'product';

  const descriptionPreview =
    pickString(raw, 'descriptionPreview', 'description_preview') ??
    pickString(raw, 'description') ??
    '';

  const candidateCount =
    pickNumber(raw, 'candidateCount') ??
    pickNumber(raw, 'candidate_count') ??
    0;

  const salaryRaw = isRecord(raw.salaryRange)
    ? raw.salaryRange
    : isRecord(raw.salary_range)
      ? raw.salary_range
      : undefined;

  return {
    id,
    title,
    department: pickString(raw, 'department') ?? '',
    location: typeof raw.location === 'string' ? raw.location : '',
    status: mappedStatus,
    createdAt:
      pickString(raw, 'createdAt', 'created_at') ?? new Date().toISOString(),
    pipelineStage,
    descriptionPreview,
    candidateCount,
    avatarUrls: Array.isArray(raw.avatarUrls)
      ? (raw.avatarUrls as string[])
      : Array.isArray(raw.avatar_urls)
        ? (raw.avatar_urls as string[])
        : [],
    departmentIcon,
    description: pickString(raw, 'description'),
    requirements: pickString(raw, 'requirements') ?? undefined,
    openingDate: pickString(raw, 'openingDate', 'opening_date'),
    closingDate: pickString(raw, 'closingDate', 'closing_date'),
    workType: pickString(raw, 'workType', 'work_type'),
    employmentType: pickString(raw, 'employmentType', 'employment_type'),
    requiredExperienceYears: pickString(
      raw,
      'requiredExperienceYears',
      'required_experience_years',
    ),
    salaryRange: salaryRaw as Job['salaryRange'] | undefined,
    matchThreshold:
      pickNumber(raw, 'matchThreshold') ?? pickNumber(raw, 'match_threshold'),
    coreSkills: Array.isArray(raw.coreSkills)
      ? (raw.coreSkills as string[])
      : Array.isArray(raw.core_skills)
        ? (raw.core_skills as string[])
        : [],
    appliedCount:
      pickNumber(raw, 'appliedCount') ?? pickNumber(raw, 'applied_count') ?? 0,
    evaluatedCount:
      pickNumber(raw, 'evaluatedCount') ?? pickNumber(raw, 'evaluated_count') ?? 0,
    pendingCandidatesCount:
      pickNumber(raw, 'pendingCandidatesCount') ??
      pickNumber(raw, 'pending_candidates_count') ??
      0,
  };
}

const DEFAULT_MATCH_THRESHOLD = 75;

function htmlToPlainText(html: string): string {
  if (!html?.trim()) return '';
  if (typeof document !== 'undefined') {
    const el = document.createElement('div');
    el.innerHTML = html;
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function dateInputToIsoUtc(dateStr: string, fallback: Date): string {
  if (!dateStr?.trim()) return fallback.toISOString();
  const d = new Date(`${dateStr.trim()}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? fallback.toISOString() : d.toISOString();
}

function formatRequiredExperienceYears(raw: string): string {
  const n = Number.parseFloat(raw);
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

function buildEvaluationCriteria(
  form: CreateJobWizardSnapshot,
): CreateJobApiPayload['evaluation_criteria'] {
  const clamp = (n: number) =>
    Math.min(10, Math.max(1, Math.round(Number.isFinite(n) ? n : 5)));
  return {
    technical_skills: clamp(form.evalWeightTechnical),
    communication: clamp(form.evalWeightCommunication),
    cultural_fit: clamp(form.evalWeightCulturalFit),
    domain_knowledge: clamp(form.evalWeightDomain),
  };
}

function uniqueSkillList(items: string[]): string[] {
  return [
    ...new Set(
      items
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
}

function mergeCoreSkills(form: CreateJobWizardSnapshot): string[] {
  if (form.skillMatching === 'strict') {
    return uniqueSkillList([
      ...form.mustHaveSkills,
      ...form.toolProficiencies,
      ...form.softSkills,
    ]);
  }
  return uniqueSkillList(
    form.flexibleCategories.flatMap((c) => c.skills)
  );
}

function skillCategoryLines(form: CreateJobWizardSnapshot): string | null {
  if (form.skillMatching !== 'flexible') return null;
  const lines = form.flexibleCategories
    .filter((c) => c.skills.length > 0)
    .map((c) => `${c.name}: ${c.skills.join(', ')}`);
  return lines.length ? lines.join('\n') : null;
}

/**
 * Maps the multi-step wizard + edited JD HTML to POST /v1/jobs body (snake_case).
 */
export function buildCreateJobPayload(
  form: CreateJobWizardSnapshot,
  descriptionHtml: string,
): CreateJobApiPayload {
  const now = new Date();
  const openingFallback = new Date(now);
  const closingFallback = new Date(now);
  closingFallback.setUTCDate(closingFallback.getUTCDate() + 30);

  const description =
    htmlToPlainText(descriptionHtml) ||
    'Role details to be finalized.';

  const minRaw = Number.parseFloat(form.salaryMin);
  const maxRaw = Number.parseFloat(form.salaryMax);
  const min = Number.isFinite(minRaw) ? minRaw : 0;
  const max = Number.isFinite(maxRaw) ? maxRaw : min;
  const salary_range = {
    min,
    max: Math.max(max, min),
    currency: (form.salaryCurrency || 'INR').trim() || 'INR',
  };

  const reqParts = [
    skillCategoryLines(form),
  ].filter(Boolean) as string[];
  const requirements = reqParts.length > 0 ? reqParts.join('\n') : null;

  const candidate_expectation = description.slice(0, 500);

  return {
    title: form.jobTitle?.trim() || 'Untitled role',
    description,
    requirements,
    department: form.department?.trim() || 'General',
    location: null,
    match_threshold: DEFAULT_MATCH_THRESHOLD,
    opening_date: dateInputToIsoUtc(form.openingDate, openingFallback),
    closing_date: dateInputToIsoUtc(form.closingDate, closingFallback),
    work_type: form.workType,
    employment_type: form.employmentType,
    required_experience_years: formatRequiredExperienceYears(
      form.requiredExperienceYears,
    ),
    salary_range,
    skill_requirement_level: form.skillMatching,
    onboarding_training: form.onboardingTraining,
    core_skills: mergeCoreSkills(form),
    evaluation_criteria: buildEvaluationCriteria(form),
    red_flags: {
      custom: form.disqualifiers.map((s) => s.trim()).filter(Boolean),
      predefined: [],
    },
    nice_to_have: {
      custom: form.niceToHaves.map((s) => s.trim()).filter(Boolean),
      predefined: [],
    },
    candidate_expectation,
  };
}

function parseJobsResponse(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (isRecord(data) && Array.isArray(data.jobs)) return data.jobs;
  throw new ApiRequestError(
    'Invalid jobs response: expected an array or an object with a jobs array',
    { body: data },
  );
}

export async function fetchJobFilters(): Promise<{ locations: string[]; departments: string[] }> {
  try {
    const { data } = await api.get<unknown>('/v1/jobs/filters');
    if (isRecord(data)) {
      return {
        locations: Array.isArray(data.locations) ? (data.locations as string[]) : [],
        departments: Array.isArray(data.departments) ? (data.departments as string[]) : [],
      };
    }
    return { locations: [], departments: [] };
  } catch (e) {
    throw toApiRequestError(e);
  }
}

export async function fetchJobs(filters?: { location?: string; department?: string }): Promise<Job[]> {
  try {
    const params = new URLSearchParams();
    if (filters?.location) params.append('location', filters.location);
    if (filters?.department) params.append('department', filters.department);

    const queryString = params.toString();
    const url = queryString ? `/v1/jobs?${queryString}` : '/v1/jobs';

    const { data } = await api.get<unknown>(url);
    const jobs = parseJobsResponse(data);
    return jobs.filter(Boolean).map((j) => normalizeJob(j));
  } catch (e) {
    throw toApiRequestError(e);
  }
}

function normalizeJobApplicant(raw: unknown, jobId: string): JobApplicant {
  if (!isRecord(raw)) {
    throw new ApiRequestError('Invalid applicant: expected an object');
  }
  const applicationId =
    pickString(raw, 'application_id', 'applicationId') || undefined;
  const explicitCandidateId =
    pickString(raw, 'candidate_id', 'candidateId') || undefined;
  const genericId = pickString(raw, 'id') || pickId(raw) || undefined;
  const resolvedId =
    applicationId || genericId || explicitCandidateId;
  if (!resolvedId) {
    throw new ApiRequestError('Invalid applicant: missing id');
  }

  const pipelineStatus = pickString(raw, 'status');

  let cardStatus: JobApplicant['cardStatus'] = 'under_review';
  if (raw.cardStatus === 'under_review' || raw.cardStatus === 'active_now') {
    cardStatus = raw.cardStatus;
  } else if (
    pipelineStatus === 'processing' ||
    pipelineStatus === 'pending' ||
    pipelineStatus === 'in_progress'
  ) {
    cardStatus = 'active_now';
  } else if (
    pipelineStatus === 'review_ready' ||
    pipelineStatus === 'under_review' ||
    (typeof raw.stage === 'number' && raw.stage > 1)
  ) {
    cardStatus = 'under_review';
  }

  const skills = Array.isArray(raw.skills) ? (raw.skills as string[]) : [];

  const stage1 =
    pickNumber(raw, 'stage1_score') ?? pickNumber(raw, 'stage1Score') ?? undefined;
  const overallMatch =
    stage1 ?? pickNumber(raw, 'overallMatch') ?? pickNumber(raw, 'overall_score') ?? 0;

  return {
    id: resolvedId,
    applicationId,
    candidateId: explicitCandidateId,
    jobId,
    fullName:
      pickString(raw, 'name', 'fullName', 'full_name', 'preferred_name') ??
      'Unknown Candidate',
    roleTitle:
      pickString(raw, 'headline', 'roleTitle', 'role_title', 'title') ?? '',
    yearsExperience:
      pickNumber(raw, 'years_experience') ??
      pickNumber(raw, 'yearsExperience') ??
      0,
    cardStatus,
    skills,
    overallMatch,
    communicationScore:
      pickNumber(raw, 'communication_score') ??
      pickNumber(raw, 'communicationScore') ??
      0,
    email: pickString(raw, 'email'),
    phone: pickString(raw, 'phone'),
    appliedAt:
      pickString(raw, 'applied_at') ??
      pickString(raw, 'appliedAt') ??
      pickString(raw, 'created_at', 'createdAt'),
    pipelineStatus,
    stage: pickNumber(raw, 'stage'),
    location: pickString(raw, 'location', 'current_city', 'currentCity'),
  };
}

export async function fetchJobById(id: string): Promise<Job> {
  try {
    const { data } = await api.get<unknown>(`/v1/jobs/${id}`);
    return normalizeJob(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}

export async function fetchJobApplicants(jobId: string): Promise<JobApplicant[]> {
  try {
    const { data } = await api.get<unknown>(`/v1/jobs/${jobId}/candidates`);
    const rawList = asArray<unknown>(data);
    return rawList.map((raw) => normalizeJobApplicant(raw, jobId));
  } catch (e) {
    throw toApiRequestError(e);
  }
}

export async function createJob(payload: CreateJobApiPayload): Promise<Job> {
  try {
    const { data } = await api.post<unknown>('/v1/jobs', payload);
    return normalizeJob(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}

export async function updateJob(id: string, updates: Partial<Job>): Promise<Job> {
  try {
    const { data } = await api.patch<unknown>(`/v1/jobs/${id}`, updates);
    return normalizeJob(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}

export async function deleteJob(id: string): Promise<void> {
  try {
    await api.delete(`/v1/jobs/${id}`);
  } catch (e) {
    throw toApiRequestError(e);
  }
}
