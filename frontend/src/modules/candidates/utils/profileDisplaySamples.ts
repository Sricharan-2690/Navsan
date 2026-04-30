import type {
  ApplicationAgentResult,
  ApplicationAiReportSummary,
} from '@/modules/candidates/types';

/** Strings that mean “no real content yet” from API or normalizers. */
const PROVISIONAL = new Set([
  '',
  '—',
  'Evaluating...',
  'AI report is still processing or not attached.',
  'See dimension scores and summary above.',
]);

export function isProvisionalText(value: string | undefined | null): boolean {
  const t = (value ?? '').trim();
  return PROVISIONAL.has(t);
}

export function resolveCopy(
  value: string | undefined | null,
  sample: string,
): { text: string; isPlaceholder: boolean } {
  const t = (value ?? '').trim();
  if (isProvisionalText(t)) {
    return { text: sample, isPlaceholder: true };
  }
  return { text: t, isPlaceholder: false };
}

export const SAMPLE_CONTACT = {
  email: 'name.surname@email.com',
  phone: '+91 98765 43210',
} as const;

export const SAMPLE_SKILLS = [
  'TypeScript',
  'React',
  'API design',
  'Stakeholder communication',
] as const;

export const SAMPLE_SUMMARY =
  '—';

export const SAMPLE_CONSISTENCY =
  '—';

export const SAMPLE_FLAGS =
  '—';

export const SAMPLE_COMMUNICATION =
  '—';

export const SAMPLE_CAREER =
  '—';

export const SAMPLE_YEARS_LABEL = '—';

export const SAMPLE_TOPIC_DEPTH = [] as const;

export const SAMPLE_RISK_POINTS = [] as const;

export const SAMPLE_AREAS_TO_PROBE = [] as const;

const SAMPLE_AGENTS: ApplicationAgentResult[] = [];

export function sampleAiReport(applicationId: string): ApplicationAiReportSummary {
  return {
    reportId: 'layout-preview',
    applicationId,
    overallScore: 0,
    confidenceLevel: '—',
    summary: '—',
    agentResults: [],
    allAgentResults: [],
    combinedReportSupplement: {},
    reportMeta: {
      processingTimeMs: 0,
      llmProvider: 'layout-preview',
      createdAt: new Date().toISOString(),
    },
  };
}
