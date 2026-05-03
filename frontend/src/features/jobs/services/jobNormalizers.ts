import { asArray, isRecord, pickNumber, pickRecord, pickString, stableId } from '@/shared/lib/record';
import type { Job, JobApplicant, JobStatus, Stage1Diagnostics } from '@/shared/types/domain';

function mapStatus(status?: string): JobStatus {
  if (status === 'active' || status === 'open') return 'open';
  if (status === 'paused') return 'paused';
  if (status === 'closed' || status === 'inactive' || status === 'archived') return 'closed';
  return 'draft';
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      return parseStringArray(parsed);
    } catch {
      return value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function normalizeSalaryRange(value: unknown): Job['salaryRange'] {
  if (!isRecord(value)) return null;
  return {
    min: pickNumber(value, 'min') ?? null,
    max: pickNumber(value, 'max') ?? null,
    currency: pickString(value, 'currency') ?? null,
    period: pickString(value, 'period') ?? null,
  };
}

export function normalizeStage1Diagnostics(raw: unknown): Stage1Diagnostics | null {
  if (!isRecord(raw)) return null;
  return {
    score: pickNumber(raw, 'score') ?? null,
    threshold: pickNumber(raw, 'threshold') ?? null,
    outcome: pickString(raw, 'outcome') ?? null,
    description: pickString(raw, 'description') ?? null,
    gateDecision: pickString(raw, 'gate_decision', 'gateDecision') ?? null,
    gateReason: pickString(raw, 'gate_reason', 'gateReason') ?? null,
    riskScore: pickNumber(raw, 'risk_score', 'riskScore') ?? null,
    matchedSkills: normalizeStringList(raw.matched_skills ?? raw.matchedSkills),
    missingSkills: normalizeStringList(raw.missing_skills ?? raw.missingSkills),
    processingTimeMs: pickNumber(raw, 'processing_time_ms', 'processingTimeMs') ?? null,
  };
}

export function normalizeJob(raw: unknown): Job {
  if (!isRecord(raw)) throw new Error('Invalid job response');
  const metadata = pickRecord(raw, 'job_metadata') ?? {};
  const id = stableId(raw, '');
  if (!id) throw new Error('Job response missing id');
  return {
    id,
    title: pickString(raw, 'title') ?? 'Untitled role',
    department: pickString(raw, 'department') ?? 'General',
    location: pickString(raw, 'location') ?? 'Remote',
    status: mapStatus(pickString(raw, 'status')),
    description: pickString(raw, 'description') ?? '',
    requirements: pickString(raw, 'requirements'),
    matchThreshold: pickNumber(raw, 'match_threshold', 'matchThreshold'),
    createdAt: pickString(raw, 'created_at', 'createdAt'),
    openingDate: pickString(raw, 'opening_date', 'openingDate'),
    closingDate: pickString(raw, 'closing_date', 'closingDate'),
    workType: pickString(raw, 'work_type', 'workType'),
    employmentType: pickString(raw, 'employment_type', 'employmentType'),
    requiredExperienceYears: pickString(raw, 'required_experience_years', 'requiredExperienceYears'),
    salaryRange: normalizeSalaryRange(raw.salary_range ?? metadata.salary_range),
    coreSkills: parseStringArray(raw.core_skills ?? metadata.core_skills),
    appliedCount: pickNumber(raw, 'applied_count', 'appliedCount', 'candidate_count', 'candidateCount') ?? 0,
    evaluatedCount: pickNumber(raw, 'evaluated_count', 'evaluatedCount') ?? 0,
    pendingCandidatesCount: pickNumber(raw, 'pending_candidates_count', 'pendingCandidatesCount') ?? 0,
  };
}

export function normalizeJobsResponse(data: unknown): Job[] {
  return asArray(data).map(normalizeJob);
}

export function normalizeJobApplicant(raw: unknown, jobId: string): JobApplicant {
  if (!isRecord(raw)) throw new Error('Invalid applicant response');
  const applicationId = pickString(raw, 'application_id', 'applicationId', 'id') ?? '';
  if (!applicationId) throw new Error('Applicant response missing application id');
  const stage1Diagnostics = normalizeStage1Diagnostics(raw.stage1_diagnostics ?? raw.stage1Diagnostics);
  return {
    id: applicationId,
    applicationId,
    candidateId: pickString(raw, 'candidate_id', 'candidateId'),
    jobId,
    name: pickString(raw, 'name', 'candidate_name', 'candidateName') ?? 'Unknown candidate',
    email: pickString(raw, 'email', 'candidate_email', 'candidateEmail') ?? '',
    phone: pickString(raw, 'phone'),
    status: pickString(raw, 'status') ?? inferApplicantStatus(stage1Diagnostics),
    stage: pickNumber(raw, 'stage'),
    stage1Score: pickNumber(raw, 'stage1_score', 'stage1Score') ?? null,
    stage1Diagnostics,
    overallScore: pickNumber(raw, 'overall_score', 'overallScore') ?? null,
    appliedAt: pickString(raw, 'applied_at', 'submitted_at', 'created_at', 'appliedAt'),
  };
}

function inferApplicantStatus(stage1Diagnostics: Stage1Diagnostics | null): string {
  if (stage1Diagnostics?.outcome) return stage1Diagnostics.outcome;
  return 'submitted';
}

export function normalizeJobApplicantsResponse(data: unknown, jobId: string): JobApplicant[] {
  const list = isRecord(data) && Array.isArray(data.candidates) ? data.candidates : asArray(data);
  return list.map((item) => normalizeJobApplicant(item, jobId));
}
