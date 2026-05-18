import { asArray, isRecord, pickNumber, pickRecord, pickString, stableId } from '@/shared/lib/record';
import { normalizeJob, normalizeStage1Diagnostics } from '@/features/jobs/services/jobNormalizers';
import type { AgentResult, AiReport, ApplicationReport, CandidateSummary } from '@/shared/types/domain';

export function normalizeCandidateSummary(raw: unknown): CandidateSummary {
  if (!isRecord(raw)) throw new Error('Invalid candidate response');
  return {
    id: stableId(raw, 'unknown'),
    name: pickString(raw, 'name', 'candidate_name', 'fullName') ?? 'Unknown candidate',
    email: pickString(raw, 'email', 'candidate_email'),
    phone: pickString(raw, 'phone'),
    location: pickString(raw, 'current_city', 'location'),
    headline: pickString(raw, 'current_role', 'headline'),
    yearsExperience: pickNumber(raw, 'years_of_experience', 'yearsExperience'),
  };
}

export function normalizeCandidatesResponse(data: unknown): CandidateSummary[] {
  return asArray(data).map(normalizeCandidateSummary);
}

function formatAgentName(value?: string): string {
  if (!value) return 'Agent';
  return value
    .replace(/[_-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function normalizeAgentResult(raw: unknown): AgentResult {
  if (!isRecord(raw)) throw new Error('Invalid agent result response');
  const result = pickRecord(raw, 'result') ?? {};
  const agentName = pickString(raw, 'agent_name', 'agentName') ?? 'agent';
  return {
    id: stableId(raw, agentName),
    agentName: formatAgentName(agentName),
    agentVersion: pickString(raw, 'agent_version', 'agentVersion'),
    score: pickNumber(raw, 'score') ?? null,
    confidenceScore: pickNumber(raw, 'confidence_score', 'confidenceScore') ?? null,
    reasoningChain: pickString(raw, 'reasoning_chain', 'reasoningChain') ?? null,
    result,
    llmMetadata: pickRecord(raw, 'llm_metadata', 'llmMetadata') ?? null,
    processingTimeMs: pickNumber(raw, 'processing_time_ms', 'processingTimeMs') ?? null,
  };
}

function summaryFromCombinedReport(report: Record<string, unknown>): string {
  const explicit = pickString(report, 'summary', 'overall_summary', 'recommendation');
  if (explicit) return explicit;
  const keys = Object.keys(report);
  return keys.length > 0 ? `Report includes ${keys.length} structured sections.` : 'Report is pending.';
}

function normalizeAiReport(raw: unknown, agentResultsInput?: unknown): AiReport | null {
  if (!isRecord(raw)) return null;
  const combinedReport = pickRecord(raw, 'combined_report', 'combinedReport') ?? {};
  const agentResults = Array.isArray(agentResultsInput)
    ? agentResultsInput.map(normalizeAgentResult)
    : Array.isArray(raw.agent_results)
      ? raw.agent_results.map(normalizeAgentResult)
      : [];
  return {
    id: stableId(raw, 'report'),
    overallScore: pickNumber(raw, 'overall_score', 'overallScore') ?? null,
    confidenceLevel: pickString(raw, 'confidence_level', 'confidenceLevel') ?? null,
    summary: summaryFromCombinedReport(combinedReport),
    combinedReport,
    agentResults,
    processingTimeMs: pickNumber(raw, 'processing_time_ms', 'processingTimeMs') ?? null,
    llmProvider: pickString(raw, 'llm_provider', 'llmProvider') ?? null,
    createdAt: pickString(raw, 'created_at', 'createdAt') ?? null,
  };
}

export function normalizeApplicationReport(data: unknown): ApplicationReport {
  if (!isRecord(data)) throw new Error('Invalid application report response');
  const application = pickRecord(data, 'application') ?? data;
  const candidateRaw = data.candidate;
  const stage2 = pickRecord(data, 'stage2_output');
  const aiReports = pickRecord(stage2 ?? {}, 'ai_reports') ?? pickRecord(data, 'ai_report', 'aiReport');
  const agentResults = stage2?.ai_agent_results ?? aiReports?.agent_results;
  const jobRaw = data.job;
  const stage1 = pickRecord(data, 'stage1_output');
  const diagnostics =
    normalizeStage1Diagnostics(application.stage1_diagnostics ?? application.stage1Diagnostics) ??
    normalizeStage1Diagnostics(stage1?.diagnostics);

  const formData = pickRecord(application, 'form_data', 'formData');

  return {
    applicationId: stableId(application, ''),
    status: pickString(application, 'status') ?? 'submitted',
    stage: pickNumber(application, 'stage'),
    stage1Score: pickNumber(application, 'stage1_score', 'stage1Score') ?? null,
    stage1Diagnostics: diagnostics,
    candidate: isRecord(candidateRaw) ? normalizeCandidateSummary(candidateRaw) : null,
    job: isRecord(jobRaw) ? normalizeJob(jobRaw) : null,
    aiReport: normalizeAiReport(aiReports, agentResults),
    transcript: data.questions_and_transcript,
    resumeUrl: pickString(application, 'resume_blob_url', 'resumeUrl') ?? null,
    submittedAt: pickString(application, 'submitted_at', 'submittedAt') ?? null,
    updatedAt: pickString(application, 'updated_at', 'updatedAt') ?? null,
    formData: formData ?? null,
    recruiterNotes: pickString(application, 'recruiter_notes', 'recruiterNotes') ?? null,
  };
}
