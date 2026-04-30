import { api } from '@/services/api';
import { isRecord, toApiRequestError } from '@/services/apiError';
import type {
  AiEvaluation,
  ApplicationAgentResult,
  ApplicationAiReportSummary,
  ApplicationProfileContext,
  ApplicationReportMeta,
  ApplicationSkill,
  Candidate,
  CandidateProfileDetail,
  CandidateUpsertPayload,
  InterviewQandA,
  Stage1Education,
  Stage1Experience,
  Stage1Project,
  Stage1SkillSet,
  Stage2AgentResult,
  Stage2Output,
} from '@/modules/candidates/types';
import { asArray } from '@/shared/utils/asArray';
import { getApplicationsApiPath } from '@/modules/candidates/services/applicationPaths';
import { getCandidatesApiPath } from '@/modules/candidates/services/candidatePaths';

const DEFAULT_EVALUATION: AiEvaluation = {
  overallScore: 0,
  decision: 'review',
  skillAssessment: 'Evaluating...',
  consistencySummary: 'Evaluating...',
  potentialFlags: 'Evaluating...',
  areasToProbe: [],
  riskPoints: [],
  careerProgression: '',
  topicDepth: [],
  communicationProfile: '',
};

function pickString(r: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'string') return v;
  }
  return '';
}

function pickNumber(r: Record<string, unknown>, ...keys: string[]): number {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return 0;
}

function pickId(r: Record<string, unknown>): string {
  const id = r.id;
  if (typeof id === 'string' && id.length > 0) return id;
  if (typeof id === 'number' && Number.isFinite(id)) return String(id);
  return '';
}

/** Normalize list/detail candidate payload from API. */
export function normalizeCandidate(raw: unknown): Candidate {
  if (!isRecord(raw)) {
    throw new Error('Invalid candidate: expected an object');
  }
  const id = pickId(raw);
  return {
    id: id || 'unknown',
    fullName:
      pickString(raw, 'name', 'fullName') || 'Unknown Candidate',
    headline: pickString(raw, 'headline') || '',
    location: pickString(raw, 'location') || 'Remote',
    yearsExperience: pickNumber(raw, 'years_experience', 'yearsExperience'),
  };
}

/**
 * GET /v1/candidates — lists candidates for the current tenant.
 */
export async function fetchCandidates(): Promise<Candidate[]> {
  try {
    const { data } = await api.get<unknown>(getCandidatesApiPath());
    const list = asArray<unknown>(data);
    return list.map((item) => normalizeCandidate(item));
  } catch (e) {
    throw toApiRequestError(e);
  }
}

/**
 * GET /v1/candidates/:id — full candidate record.
 */
export async function fetchCandidateById(id: string): Promise<Candidate> {
  try {
    const { data } = await api.get<unknown>(getCandidatesApiPath(id));
    return normalizeCandidate(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}

/**
 * PATCH /v1/applications/:id — update application status.
 */
export async function updateApplicationStatus(applicationId: string, status: string): Promise<void> {
  try {
    await api.patch(`/v1/applications/${applicationId}`, { status }, {
      headers: {
        'x-tenant-id': 'navsan',
      },
    });
  } catch (e) {
    throw toApiRequestError(e);
  }
}

/**
 * POST /v1/candidates — register or update (upsert).
 */
export async function upsertCandidate(
  payload: CandidateUpsertPayload,
): Promise<Candidate> {
  try {
    const { data } = await api.post<unknown>(
      getCandidatesApiPath(),
      payload,
    );
    return normalizeCandidate(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}

function isTopicScore(v: unknown): v is { label: string; score: number; max: number } {
  return (
    isRecord(v) &&
    typeof v.label === 'string' &&
    typeof v.score === 'number' &&
    typeof v.max === 'number'
  );
}

function asAiEvaluation(value: unknown): AiEvaluation {
  if (!isRecord(value)) return { ...DEFAULT_EVALUATION };
  const topicRaw = Array.isArray(value.topicDepth) ? value.topicDepth : [];
  return {
    overallScore:
      typeof value.overallScore === 'number' ? value.overallScore : 0,
    decision:
      value.decision === 'strong_hire' ||
        value.decision === 'review' ||
        value.decision === 'pass'
        ? value.decision
        : 'review',
    skillAssessment: pickString(value, 'skillAssessment'),
    consistencySummary: pickString(value, 'consistencySummary'),
    potentialFlags: pickString(value, 'potentialFlags'),
    areasToProbe: Array.isArray(value.areasToProbe)
      ? (value.areasToProbe as string[])
      : [],
    riskPoints: Array.isArray(value.riskPoints)
      ? (value.riskPoints as string[])
      : [],
    careerProgression: pickString(value, 'careerProgression'),
    topicDepth: topicRaw.filter(isTopicScore),
    communicationProfile: pickString(value, 'communicationProfile'),
  };
}

function pickApplicationProfileOverlays(
  app: Record<string, unknown>,
): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const k of [
    'shortlisted',
    'confidencePct',
    'confidence_pct',
    'evaluation',
    'coreSkills',
  ]) {
    if (k in app && app[k] !== undefined) o[k] = app[k];
  }
  if (
    typeof o['confidence_pct'] === 'number' &&
    o['confidencePct'] === undefined
  ) {
    o['confidencePct'] = o['confidence_pct'];
  }
  return o;
}

/** If the application payload nests the person under `candidate`, merge for profile fields. */
function getProfileSourceFromApplication(
  data: Record<string, unknown>,
): Record<string, unknown> {
  const c = data.candidate;
  if (isRecord(c)) {
    return { ...c, ...pickApplicationProfileOverlays(data) };
  }
  return data;
}

const AGENT_LABEL: Record<string, string> = {
  technical: 'Technical',
  communication: 'Communication',
  experience: 'Experience',
  culture_fit: 'Culture fit',
  role_specific: 'Role / stack fit',
  overall: 'Overall',
};

function formatAgentName(raw: string): string {
  const t = raw.trim();
  if (!t) return 'Agent';
  const lower = t.toLowerCase();
  if (AGENT_LABEL[lower]) return AGENT_LABEL[lower];
  return t
    .split(/[_\s]+/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

function confidenceLevelToPct(level: string): number {
  const l = String(level).toLowerCase();
  if (l === 'high') return 92;
  if (l === 'medium' || l === 'med' || l === 'mid') return 72;
  if (l === 'low') return 48;
  return 80;
}

function isApplicationShortlistedStatus(status: string): boolean {
  return (
    String(status).toLowerCase() === 'shortlisted' ||
    String(status).toLowerCase() === 'next_stage' ||
    String(status).toLowerCase() === 'selected'
  );
}

function buildAiReportSummary(
  ar: Record<string, unknown>,
): ApplicationAiReportSummary {
  const reportId = pickString(ar, 'id') || 'unknown';
  const applicationId = pickString(ar, 'application_id', 'applicationId') || '';
  const overall = pickNumber(ar, 'overall_score', 'overallScore');
  const confidenceLevel = pickString(ar, 'confidence_level', 'confidenceLevel') || '—';
  const cr = isRecord(ar['combined_report'])
    ? (ar['combined_report'] as Record<string, unknown>)
    : null;
  const summary = cr && typeof cr['summary'] === 'string' ? (cr['summary'] as string) : '';
  const combinedReportSupplement: Record<string, unknown> = {};
  if (cr) {
    for (const [k, v] of Object.entries(cr)) {
      if (k === 'summary') continue;
      combinedReportSupplement[k] = v;
    }
  }

  const reportMeta: ApplicationReportMeta = {
    processingTimeMs: pickNumber(ar, 'processing_time_ms', 'processingTimeMs'),
    llmProvider: pickString(ar, 'llm_provider', 'llmProvider') || '—',
    createdAt: pickString(ar, 'created_at', 'createdAt') || '—',
  };

  const rawAgents = Array.isArray(ar['agent_results'])
    ? (ar['agent_results'] as unknown[])
    : [];
  const allAgentResults: ApplicationAgentResult[] = [];
  const agentResults: ApplicationAgentResult[] = [];
  for (const row of rawAgents) {
    if (!isRecord(row)) continue;
    const rawName = pickString(row, 'agent_name', 'agentName') || 'unknown';
    const res = row['result'];
    const details =
      isRecord(res) && typeof res['details'] === 'string'
        ? (res['details'] as string)
        : isRecord(res) &&
          typeof (res as Record<string, unknown>)['summary'] === 'string'
          ? String((res as Record<string, unknown>)['summary'])
          : '';
    const score = pickNumber(row, 'score') || 0;
    const id = pickString(row, 'id') || `${rawName}-${score}`;
    const item: ApplicationAgentResult = {
      id,
      agentName: formatAgentName(rawName),
      score,
      maxScore: 100,
      details,
    };
    allAgentResults.push(item);
    if (rawName.toLowerCase() !== 'overall') {
      agentResults.push(item);
    }
  }
  const order: Record<string, number> = {
    Technical: 0,
    Communication: 1,
    Experience: 2,
    'Culture fit': 3,
    'Role / stack fit': 4,
  };
  agentResults.sort(
    (a, b) =>
      (order[a.agentName] ?? 99) - (order[b.agentName] ?? 99) || b.score - a.score,
  );

  return {
    reportId,
    applicationId,
    overallScore: overall,
    confidenceLevel,
    summary: summary || (agentResults[0] ? agentResults[0].details : ''),
    agentResults,
    allAgentResults,
    combinedReportSupplement,
    reportMeta,
  };
}

function buildEvaluationFromApplicationPayload(
  app: Record<string, unknown>,
  aiReport: ApplicationAiReportSummary,
): AiEvaluation {
  const overall = aiReport.overallScore;
  const summary = aiReport.summary;
  const decision: AiEvaluation['decision'] =
    overall >= 86 ? 'strong_hire' : overall >= 60 ? 'review' : 'pass';
  const comm = aiReport.agentResults.find(
    (a) => a.agentName === 'Communication',
  );
  const commDetails = comm?.details || '';
  const experience = aiReport.agentResults.find(
    (a) => a.agentName === 'Experience',
  );
  const roleFit = aiReport.agentResults.find(
    (a) => a.agentName === 'Role / stack fit',
  );
  const topicDepth = aiReport.agentResults.map((a) => ({
    label: a.agentName,
    score: a.score,
    max: a.maxScore,
  }));
  const status = pickString(app, 'status') || '';
  const flagsFromRole = roleFit?.details
    ? `Stack fit: ${roleFit.details}`
    : isApplicationShortlistedStatus(status)
      ? 'Shortlisted in pipeline'
      : '—';
  return {
    overallScore: overall,
    decision,
    skillAssessment: summary || 'AI report summary not available yet.',
    consistencySummary:
      experience?.details
        ? `Experience signal: ${experience.details}`
        : 'See dimension scores and summary above.',
    potentialFlags: flagsFromRole,
    areasToProbe:
      roleFit?.details && roleFit.score < 80
        ? ['Clarify: role/stack fit', roleFit.details]
        : [],
    riskPoints: roleFit && roleFit.score < 75
      ? [`Role/stack score ${roleFit.score}/100 — ${roleFit.details}`]
      : [],
    careerProgression: commDetails || summary,
    topicDepth: topicDepth.length
      ? topicDepth
      : [
        {
          label: 'Overall',
          score: overall,
          max: 100,
        },
      ],
    communicationProfile: commDetails || (summary || '—'),
  };
}

function mapApplicationResponseToProfile(
  data: Record<string, unknown>,
): CandidateProfileDetail {
  // New nested API shape: { application, candidate, stage1_output, … }
  if (isRecord(data['application'])) {
    return mapNewApplicationResponseToProfile(data);
  }
  // Legacy flat shape fallback
  return mapLegacyApplicationResponseToProfile(data);
}

/** Parses the real API: { application, candidate, stage1_output, questions_and_transcript } */
function mapNewApplicationResponseToProfile(
  data: Record<string, unknown>,
): CandidateProfileDetail {
  const app = isRecord(data['application']) ? (data['application'] as Record<string, unknown>) : {};
  const cand = isRecord(data['candidate']) ? (data['candidate'] as Record<string, unknown>) : {};
  const s1 = isRecord(data['stage1_output']) ? (data['stage1_output'] as Record<string, unknown>) : null;
  const qt = isRecord(data['questions_and_transcript']) ? (data['questions_and_transcript'] as Record<string, unknown>) : null;

  const id = pickId(cand) || pickId(app) || 'unknown';
  const fullName = pickString(cand, 'name', 'preferred_name') || 'Unknown';
  const email = pickString(cand, 'email') || '';
  const phone = pickString(cand, 'phone') || '';
  const currentRole = pickString(app, 'current_role') || '';
  const currentCity = pickString(cand, 'current_city') || '';
  const yoe = (() => {
    const v = app['years_of_experience'];
    const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : 0;
    return Number.isFinite(n) ? n : 0;
  })();

  const appId = pickId(app) || '';
  const jobId = pickString(app, 'job_id') || '';
  const status = pickString(app, 'status') || 'submitted';
  const stage = pickNumber(app, 'stage') || 0;
  const s1Score = pickNumber(app, 'stage1_score') || 0;
  const submittedAt = pickString(app, 'submitted_at') || '—';
  const resumeUrl = pickString(app, 'resume_blob_url') || undefined;
  const audioUrl = pickString(app, 'audio_blob_url') || undefined;
  const noticePeriod = pickString(app, 'notice_period') || '';
  const toMoney = (k: string) => {
    const v = app[k];
    const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : undefined;
    return n !== undefined && Number.isFinite(n) ? n : undefined;
  };

  // Application skills (with proficiency)
  const applicationSkills: ApplicationSkill[] = Array.isArray(app['skills'])
    ? (app['skills'] as unknown[]).filter(isRecord).map((s) => ({
      skill_name: pickString(s, 'skill_name') || '',
      proficiency_level: pickString(s, 'proficiency_level') || '',
    }))
    : [];

  // stage1_output sub-blocks
  const screening = isRecord(s1?.['screening_result']) ? (s1!['screening_result'] as Record<string, unknown>) : null;
  const ns = isRecord(s1?.['non_sensitive_data']) ? (s1!['non_sensitive_data'] as Record<string, unknown>) : null;
  const sd = isRecord(s1?.['sensitive_data']) ? (s1!['sensitive_data'] as Record<string, unknown>) : null;

  const stage1Description = screening ? pickString(screening, 'description') : '';
  const stage1Summary = ns ? pickString(ns, 'summary') : '';
  const stage1Confidence = (() => {
    const m = isRecord(ns?.['metadata']) ? (ns!['metadata'] as Record<string, unknown>) : null;
    return m && typeof m['confidence'] === 'number' ? (m['confidence'] as number) : undefined;
  })();

  const skillsBlock = isRecord(ns?.['skills']) ? (ns!['skills'] as Record<string, unknown>) : null;
  const stage1Skills: Stage1SkillSet | undefined = skillsBlock ? {
    primary: Array.isArray(skillsBlock['primary']) ? (skillsBlock['primary'] as string[]) : [],
    secondary: Array.isArray(skillsBlock['secondary']) ? (skillsBlock['secondary'] as string[]) : [],
  } : undefined;

  const experience: Stage1Experience[] = Array.isArray(ns?.['experience'])
    ? (ns!['experience'] as unknown[]).filter(isRecord).map((e) => ({
      start: pickString(e, 'start') || '', end: pickString(e, 'end') || '',
      title: pickString(e, 'title') || '', company: pickString(e, 'company') || '',
      highlights: Array.isArray(e['highlights']) ? (e['highlights'] as string[]) : [],
    })) : [];

  const projects: Stage1Project[] = Array.isArray(ns?.['projects'])
    ? (ns!['projects'] as unknown[]).filter(isRecord).map((p) => ({
      name: pickString(p, 'name') || '', description: pickString(p, 'description') || '',
    })) : [];

  const education: Stage1Education[] = Array.isArray(ns?.['education'])
    ? (ns!['education'] as unknown[]).filter(isRecord).map((e) => ({
      year: typeof e['year'] === 'number' ? (e['year'] as number) : 0,
      degree: pickString(e, 'degree') || '', institution: pickString(e, 'institution') || '',
    })) : [];

  const achievements: string[] = Array.isArray(ns?.['achievements']) ? (ns!['achievements'] as string[]) : [];
  const extra = isRecord(ns?.['extra_sections']) ? (ns!['extra_sections'] as Record<string, unknown>) : null;
  const languages: string[] = Array.isArray(extra?.['languages']) ? (extra!['languages'] as string[]) : [];
  const coursework: string[] = Array.isArray(extra?.['coursework']) ? (extra!['coursework'] as string[]) : [];

  const links = isRecord(sd?.['links']) ? (sd!['links'] as Record<string, unknown>) : null;
  const githubUrl = links ? pickString(links, 'github') : '';
  const linkedinUrl = pickString(cand, 'linkedin_url') || (links ? pickString(links, 'linkedin') : '') || '';
  const portfolioUrl = pickString(cand, 'portfolio_url') || '';

  // Q&A
  const transcript = isRecord(qt?.['transcript']) ? (qt!['transcript'] as Record<string, unknown>) : null;
  const rawQ: unknown[] = Array.isArray(transcript?.['questions'])
    ? (transcript!['questions'] as unknown[])
    : Array.isArray(qt?.['questions']) ? (qt!['questions'] as unknown[]) : [];
  const questionsAndAnswers: InterviewQandA[] = rawQ.filter(isRecord).map((q) => ({
    qid: pickString(q, 'qid') || '',
    question: pickString(q, 'question') || '',
    answer: pickString(q, 'answer') || '',
    difficulty: pickString(q, 'difficulty') || 'Intermediate',
  }));

  // Parse stage2_output robustly from the real API response
  const s2Raw = isRecord(data['stage2_output']) ? (data['stage2_output'] as Record<string, unknown>) : null;
  let stage2Output: Stage2Output | null = null;

  if (s2Raw) {
    const aiReports = isRecord(s2Raw['ai_reports'])
      ? (s2Raw['ai_reports'] as Record<string, unknown>)
      : s2Raw; // Fallback if flat
    const combinedReport = isRecord(aiReports['combined_report'])
      ? (aiReports['combined_report'] as Record<string, unknown>)
      : null;
    const scoreBreakdown = combinedReport && isRecord(combinedReport['score_breakdown'])
      ? (combinedReport['score_breakdown'] as Record<string, unknown>)
      : (isRecord(aiReports['score_breakdown']) ? (aiReports['score_breakdown'] as Record<string, unknown>) : null);

    const s2Agents: Stage2AgentResult[] = [];
    if (scoreBreakdown) {
      // Map components from score_breakdown
      const labels: Record<string, string> = {
        core_skills: 'Technical',
        experience_relevance: 'Experience',
        communication: 'Communication',
        domain_knowledge: 'Role / Stack Fit',
        behavioral_fit: 'Culture Fit',
      };

      const EXCLUDED_KEYS = ['derivation_note', 'risk_penalty', 'low_signal_penalty', 'calibration_adjustment'];
      Object.keys(scoreBreakdown).forEach((k) => {
        if (EXCLUDED_KEYS.includes(k)) return;
        const b = isRecord(scoreBreakdown[k]) ? (scoreBreakdown[k] as Record<string, unknown>) : null;
        if (!b) return;

        let rawScore = typeof b['score'] === 'number' ? b['score'] : 0;
        if (rawScore > 1) {
          rawScore = rawScore / 10;
        } else if (rawScore > 0 && rawScore <= 1) {
          rawScore = rawScore * 10;
        }
        s2Agents.push({
          id: k,
          agentName: labels[k] || k.replace(/_/g, ' '),
          score: Math.round(rawScore * 10) / 10,
          maxScore: 10,
          details: b ? (pickString(b, 'reasoning') || '') : 'Not evaluated',
        });
      });
    } else if (Array.isArray(s2Raw['agent_results'])) {
      // Fallback to legacy structure
      (s2Raw['agent_results'] as unknown[]).filter(isRecord).forEach((r) => {
        const resultBlock = isRecord(r['result']) ? (r['result'] as Record<string, unknown>) : null;
        let legacyScore = typeof r['score'] === 'number' ? r['score'] : 0;
        if (legacyScore > 1) {
          legacyScore = legacyScore / 10;
        } else if (legacyScore > 0 && legacyScore <= 1) {
          legacyScore = legacyScore * 10;
        }
        s2Agents.push({
          id: pickString(r, 'id') || '',
          agentName: pickString(r, 'agent_name', 'agentName') || '',
          score: Math.round(legacyScore * 10) / 10,
          maxScore: 10,
          details: (resultBlock ? pickString(resultBlock, 'details', 'summary') : '') || pickString(r, 'details') || '',
        });
      });
    }

    const evalSummary = combinedReport && isRecord(combinedReport['evaluation_summary'])
      ? (combinedReport['evaluation_summary'] as Record<string, unknown>)
      : null;

    const summaryText =
      (evalSummary ? pickString(evalSummary, 'summary_statement') : '') ||
      (combinedReport && isRecord(combinedReport['final_decision']) ? pickString(combinedReport['final_decision'] as Record<string, unknown>, 'hiring_manager_note') : '') ||
      pickString(aiReports, 'summary') ||
      '';

    // Extract extra features
    const strengths = combinedReport && Array.isArray(combinedReport['strengths'])
      ? (combinedReport['strengths'] as string[])
      : [];
    const missingSkills = combinedReport && Array.isArray(combinedReport['missing_skills'])
      ? (combinedReport['missing_skills'] as string[])
      : [];
    const finalDecision = combinedReport && isRecord(combinedReport['final_decision']) ? (combinedReport['final_decision'] as Record<string, unknown>) : null;
    const justification = finalDecision && isRecord(finalDecision['justification']) ? (finalDecision['justification'] as Record<string, unknown>) : null;
    const concerns = justification && Array.isArray(justification['concerns']) ? (justification['concerns'] as string[]) : [];

    const coreSkillAnalysisRaw = combinedReport && Array.isArray(combinedReport['core_skill_analysis'])
      ? combinedReport['core_skill_analysis']
      : [];
    const coreSkillAnalysis = coreSkillAnalysisRaw.map((s): NonNullable<Stage2Output['coreSkillAnalysis']>[number] => {
      const obj = isRecord(s) ? (s as Record<string, unknown>) : {};
      return {
        skill: pickString(obj, 'skill') || '',
        status: pickString(obj, 'status') || '',
        remarks: pickString(obj, 'remarks') || '',
        proficiency: pickString(obj, 'proficiency') || '',
        evidence: Array.isArray(obj['evidence']) ? (obj['evidence'] as any[]) : [],
      };
    }).filter(s => s.skill);

    const interviewGuidance = combinedReport && isRecord(combinedReport['interview_guidance'])
      ? (combinedReport['interview_guidance'] as Record<string, unknown>)
      : null;
    const focusAreasRaw = interviewGuidance && Array.isArray(interviewGuidance['focus_areas'])
      ? interviewGuidance['focus_areas']
      : [];
    const focusAreas = focusAreasRaw.map((f): { area: string; reason: string } => {
      if (typeof f === 'string') return { area: f, reason: '' };
      const obj = isRecord(f) ? (f as Record<string, unknown>) : {};
      return {
        area: pickString(obj, 'area') || '',
        reason: pickString(obj, 'reason') || '',
      };
    }).filter(f => f.area);

    const questionsRaw = interviewGuidance && Array.isArray(interviewGuidance['suggested_questions'])
      ? interviewGuidance['suggested_questions']
      : [];
    const suggestedQuestions = questionsRaw.map((q): { purpose: string; question: string } => {
      if (typeof q === 'string') return { purpose: '', question: q };
      const obj = isRecord(q) ? (q as Record<string, unknown>) : {};
      return {
        purpose: pickString(obj, 'purpose') || '',
        question: pickString(obj, 'question') || '',
      };
    }).filter(q => q.question);

    const riskValidationQuestionsRaw = interviewGuidance && Array.isArray(interviewGuidance['risk_validation_questions'])
      ? interviewGuidance['risk_validation_questions']
      : [];
    const riskValidationQuestions = riskValidationQuestionsRaw.map((q): { question: string; related_risk: string } => {
      const obj = isRecord(q) ? (q as Record<string, unknown>) : {};
      return {
        question: pickString(obj, 'question') || '',
        related_risk: pickString(obj, 'related_risk') || '',
      };
    }).filter(q => q.question);

    const gateRej = combinedReport && isRecord(combinedReport['gate_rejection'])
      ? (combinedReport['gate_rejection'] as Record<string, unknown>)
      : null;

    // Parse Signal Quality
    const signalQualRaw = combinedReport && isRecord(combinedReport['signal_quality'])
      ? (combinedReport['signal_quality'] as Record<string, unknown>)
      : null;
    const signalQuality = signalQualRaw
      ? {
        overallSignalStrength: pickString(signalQualRaw, 'overall_signal_strength') || '',
        lowSignalFlags: Array.isArray(signalQualRaw['low_signal_flags']) ? (signalQualRaw['low_signal_flags'] as string[]) : [],
        resumeCompleteness: pickString(signalQualRaw, 'resume_completeness') || '',
        transcriptWordCount: pickNumber(signalQualRaw, 'transcript_word_count') || 0,
      }
      : undefined;

    const derivationNote = scoreBreakdown ? pickString(scoreBreakdown, 'derivation_note') : '';

    // Career Progression (from separate output block)
    const cpRaw = isRecord(s2Raw['career_progression_output']) ? (s2Raw['career_progression_output'] as Record<string, unknown>) : null;
    const cpDetails = cpRaw && isRecord(cpRaw['career_progression']) ? (cpRaw['career_progression'] as Record<string, unknown>) : null;
    const exSummary = cpRaw && isRecord(cpRaw['experience_summary']) ? (cpRaw['experience_summary'] as Record<string, unknown>) : null;

    const careerProgression: Stage2Output['careerProgression'] | undefined = cpRaw ? {
      summary: cpDetails ? pickString(cpDetails, 'summary') || '' : '',
      trajectory: cpDetails ? pickString(cpDetails, 'trajectory') || '' : '',
      trajectoryRisk: pickString(cpRaw, 'trajectory_risk') || '',
      relevantYears: exSummary ? pickNumber(exSummary, 'relevant_years') || 0 : 0,
      totalYears: exSummary ? pickNumber(exSummary, 'total_years') || 0 : 0,
      seniorityMatch: exSummary ? pickString(exSummary, 'seniority_match') || '' : '',
    } : undefined;

    // Parse JD Match Score
    const jdRaw = aiReports['jd_match_score'];
    const jdMatchScore = typeof jdRaw === 'number' ? jdRaw : typeof jdRaw === 'string' ? parseFloat(jdRaw) : undefined;

    let rawOverall = typeof aiReports['overall_score'] === 'number' ? (aiReports['overall_score'] as number) : 0;
    if (rawOverall > 0 && rawOverall <= 1) {
      rawOverall = Math.round(rawOverall * 100);
    }
    const fdRaw = (combinedReport ? combinedReport['final_decision'] : null) || s2Raw['final_decision'];
    const s2Decision = typeof fdRaw === 'string' 
      ? fdRaw 
      : isRecord(fdRaw) 
        ? (pickString(fdRaw as Record<string, unknown>, 'verdict') || 
           pickString(fdRaw as Record<string, unknown>, 'decision') || 
           pickString(fdRaw as Record<string, unknown>, 'recommendation'))
        : undefined;

    stage2Output = {
      overallScore: rawOverall,
      summary: summaryText,
      decision: s2Decision,
      agentResults: s2Agents,
      strengths,
      missingSkills,
      focusAreas,
      suggestedQuestions,
      roleFit: evalSummary ? pickString(evalSummary, 'role_fit') : undefined,
      recommendation: evalSummary ? pickString(evalSummary, 'recommendation') : undefined,
      jdMatchScore,
      signalQuality,
      concerns,
      coreSkillAnalysis,
      riskValidationQuestions,
      derivationNote,
      careerProgression,
      gateRejection: gateRej
        ? {
          reason: pickString(gateRej, 'reason') || '',
          reasonDetail: pickString(gateRej, 'reason_detail') || '',
          rejectedAtGate: typeof gateRej['rejected_at_gate'] === 'boolean' ? (gateRej['rejected_at_gate'] as boolean) : false,
        }
        : undefined,
    };
  }

  const s1ScoreBased = s1Score || (screening ? pickNumber(screening, 'score') : 0);
  const finalScore = stage2Output ? stage2Output.overallScore : s1ScoreBased;
  const decision: AiEvaluation['decision'] = finalScore >= 90 ? 'strong_hire' : finalScore >= 51 ? 'review' : 'pass';
  const coreSkills = stage1Skills?.primary.length ? stage1Skills.primary : applicationSkills.map((s) => s.skill_name);
  const confidencePct = stage1Confidence != null
    ? Math.round(stage1Confidence * 100)
    : Math.min(100, Math.max(50, Math.round(52 + finalScore * 0.45)));

  const applicationContext: ApplicationProfileContext = {
    applicationId: appId, jobId, jobTitle: currentRole || 'Role',
    status, stage, stage1Score: s1ScoreBased, submittedAt, resumeUrl, audioUrl,
    currentRole, yearsOfExperience: yoe, noticePeriod,
    expectedCtc: toMoney('expected_ctc'), currentCtc: toMoney('current_ctc'),
    workAuthStatus: typeof app['work_auth_status'] === 'boolean' ? (app['work_auth_status'] as boolean) : undefined,
    currentCity, relocationStatus: pickString(cand, 'relocation_status') || '',
    linkedinUrl, portfolioUrl, githubUrl,
    stage1Description, stage1Summary, stage1Confidence,
    stage1Skills, applicationSkills, experience, projects,
    education, achievements, languages, coursework, questionsAndAnswers,
    stage2Output,
  };

  return {
    id, fullName, headline: currentRole, location: currentCity, yearsExperience: yoe,
    email, phone, title: currentRole,
    shortlisted: isApplicationShortlistedStatus(status), confidencePct, coreSkills,
    evaluation: {
      overallScore: finalScore, decision,
      skillAssessment: stage1Description || stage1Summary || 'Screening in progress.',
      consistencySummary: '', potentialFlags: '', areasToProbe: [],
      riskPoints: [], careerProgression: '', topicDepth: [], communicationProfile: '',
    },
    applicationContext,
  };
}

/** Legacy flat API shape fallback. */
function mapLegacyApplicationResponseToProfile(
  app: Record<string, unknown>,
): CandidateProfileDetail {
  const merged = getProfileSourceFromApplication(app);
  const job = isRecord(app.job) ? app.job : null;
  const arRaw = isRecord(app.ai_report) ? (app.ai_report as Record<string, unknown>) : null;
  const base = mapRecordToCandidateProfile(merged);
  const jobId = job ? pickId(job) : pickString(app, 'job_id', 'jobId') || '';
  const jobTitle = (job && pickString(job, 'title')) || pickString(merged, 'headline') || 'Role';
  const appId = pickId(app) || pickString(app, 'id', 'application_id');
  const stage1OnApp = pickNumber(app, 'stage1_score', 'stage1Score');
  const status = pickString(app, 'status') || 'submitted';
  const stage = pickNumber(app, 'stage', 'Stage') || 0;
  const submittedAt = pickString(app, 'submitted_at', 'submittedAt', 'created_at', 'createdAt') || '—';
  const resumeUrl = pickString(app, 'resume_blob_url', 'resumeBlobUrl') || undefined;
  const audioUrl = pickString(app, 'audio_blob_url', 'audioBlobUrl') || undefined;
  let applicationContext: ApplicationProfileContext = {
    applicationId: appId, jobId: jobId || '—', jobTitle, status,
    stage: Number.isFinite(stage) ? stage : 0, stage1Score: stage1OnApp, submittedAt, resumeUrl, audioUrl,
  };
  const shortlisted = isApplicationShortlistedStatus(status);
  if (arRaw) {
    const aiReport = buildAiReportSummary(arRaw);
    applicationContext = { ...applicationContext, aiReport };
    const cl = String(aiReport.confidenceLevel).trim();
    const confidencePct = !cl || cl === '—'
      ? Math.min(100, Math.max(50, Math.round(52 + aiReport.overallScore * 0.45)))
      : Math.min(100, Math.max(0, Math.round((confidenceLevelToPct(cl) + aiReport.overallScore) / 2)));
    const ev = buildEvaluationFromApplicationPayload(app, aiReport);
    return { ...base, title: jobTitle, email: base.email, phone: base.phone, shortlisted, confidencePct, evaluation: ev, applicationContext };
  }
  const evFromStage: AiEvaluation = {
    ...DEFAULT_EVALUATION, overallScore: stage1OnApp || 0, decision: 'review',
    skillAssessment: 'AI report is still processing or not attached.',
  };
  return {
    ...base, title: jobTitle, shortlisted,
    confidencePct: stage1OnApp > 0 ? Math.min(100, stage1OnApp) : base.confidencePct,
    evaluation: evFromStage, applicationContext,
  };
}

function mapRecordToCandidateProfile(
  data: Record<string, unknown>,
): CandidateProfileDetail {
  const base = normalizeCandidate(data);
  const coreSkills = Array.isArray(data.coreSkills)
    ? (data.coreSkills as string[])
    : [];
  const confidenceFromSnake =
    typeof data['confidence_pct'] === 'number'
      ? (data['confidence_pct'] as number)
      : undefined;
  return {
    ...base,
    email: pickString(data, 'email'),
    phone: pickString(data, 'phone'),
    title: pickString(data, 'headline'),
    shortlisted:
      typeof data.shortlisted === 'boolean' ? data.shortlisted : false,
    confidencePct:
      typeof data.confidencePct === 'number'
        ? data.confidencePct
        : confidenceFromSnake ?? 85,
    coreSkills,
    evaluation: data.evaluation
      ? asAiEvaluation(data.evaluation)
      : DEFAULT_EVALUATION,
  };
}

/**
 * Profile view: detailed record for candidate page (`GET /v1/candidates/:id`).
 */
export async function fetchCandidateProfile(
  id: string,
): Promise<CandidateProfileDetail> {
  try {
    const { data } = await api.get<unknown>(getCandidatesApiPath(id));
    if (!isRecord(data)) {
      throw new Error('Invalid profile response');
    }
    return mapRecordToCandidateProfile(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}

/**
 * Job pipeline profile: `GET /v1/applications/:application_id` (application-scoped
 * candidate + evaluation). Accepts a nested `candidate` object or a flat body.
 */
export async function fetchApplicationProfile(
  applicationId: string,
): Promise<CandidateProfileDetail> {
  try {
    const { data } = await api.get<unknown>(getApplicationsApiPath(applicationId));
    if (!isRecord(data)) {
      throw new Error('Invalid application response');
    }
    return mapApplicationResponseToProfile(data);
  } catch (e) {
    throw toApiRequestError(e);
  }
}
