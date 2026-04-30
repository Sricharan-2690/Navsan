import type { ApplicationAiReportSummary } from '@/modules/candidates/types';

export type CoreSkillMappingRow = {
  skill: string;
  status: 'Present' | 'Partial' | 'Absent';
  proficiency: string;
  confidence: string;
  evidence: string;
};

export const SAMPLE_CORE_SKILL_ROWS: CoreSkillMappingRow[] = [];

export type ExperienceMetric = {
  key: string;
  value: string;
  sub: string;
  valueClass: string;
};

export type ExperienceHistoryRow = {
  company: string;
  role: string;
  duration: string;
  relevance: string;
  keyWork: string;
};

export type RiskDesignCard = {
  id: string;
  tone: 'success' | 'warning' | 'neutral';
  title: string;
  badgeRight?: string;
  body: string;
  action?: { prefix: string; text: string };
};

export const SAMPLE_EXPERIENCE_METRICS: ExperienceMetric[] = [
  { key: 'm1', value: '—', sub: 'TOTAL YEARS', valueClass: 'text-foreground' },
  { key: 'm2', value: '—', sub: 'RELEVANT YEARS', valueClass: 'text-foreground' },
  { key: 'm3', value: '—', sub: 'CAREER TREND', valueClass: 'text-muted' },
  { key: 'm4', value: '—', sub: 'ROLE ALIGNMENT', valueClass: 'text-muted' },
];

export const SAMPLE_EXPERIENCE_NARRATIVE = '—';

export const SAMPLE_EXPERIENCE_TABLE: ExperienceHistoryRow[] = [];

export const SAMPLE_RISK_DESIGN_CARDS: RiskDesignCard[] = [];

/** Never surface the word "Medium" for model / skill confidence — use "Mid". */
export function formatConfidenceNoMedium(value: string | undefined | null): string {
  const t = (value ?? '').trim();
  if (!t || t === '—') return '—';
  if (t.toLowerCase() === 'medium') return 'Mid';
  return t;
}

function roleFitSnippet(ar: ApplicationAiReportSummary | undefined): string {
  if (!ar) return '';
  const row = ar.allAgentResults.find(
    (r) =>
      /role|stack|fit/i.test(r.agentName) &&
      !/^overall$/i.test(r.agentName.trim()),
  );
  return (row?.details ?? '').trim();
}

export function buildCoreSkillMappingRows(
  skills: readonly string[],
  ar: ApplicationAiReportSummary | undefined,
): CoreSkillMappingRow[] {
  if (!skills.length) {
    return [];
  }
  const snippet = roleFitSnippet(ar);
  return skills.map((skill) => ({
    skill,
    status: 'Present',
    proficiency: '—',
    confidence: '—',
    evidence: snippet ? (snippet.length > 90 ? `${snippet.slice(0, 87)}…` : snippet) : 'Matched from profile',
  }));
}

export function buildExperienceMetrics(
  yearsExperience: number,
  useSample: boolean,
): ExperienceMetric[] {
  if (useSample || yearsExperience <= 0) {
    return [...SAMPLE_EXPERIENCE_METRICS];
  }
  const total = Math.max(0.1, yearsExperience);
  const relevant = Math.min(total, Math.max(0, total * 0.85));
  return [
    {
      key: 'm1',
      value: total.toFixed(1),
      sub: 'TOTAL YEARS',
      valueClass: 'text-foreground',
    },
    {
      key: 'm2',
      value: relevant.toFixed(1),
      sub: 'RELEVANT YEARS',
      valueClass: 'text-foreground',
    },
    {
      key: 'm3',
      value: '—',
      sub: 'CAREER TREND',
      valueClass: 'text-muted',
    },
    {
      key: 'm4',
      value: '—',
      sub: 'ROLE ALIGNMENT',
      valueClass: 'text-muted',
    },
  ];
}

export function experienceTableRows(): ExperienceHistoryRow[] {
  return [];
}
