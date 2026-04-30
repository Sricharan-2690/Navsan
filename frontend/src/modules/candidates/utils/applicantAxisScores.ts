import type { JobApplicant } from '@/modules/candidates/types';

export const APPLICANT_METRIC_LABELS = [
  'Culture Fit',
  'System Design',
  'Communication',
  'Problem Solving',
] as const;

export function pickNumber(value: number | undefined, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i);
  }
  return Math.abs(h);
}

/** When API only sends stage1 / overall score, spread into chart axes. */
export function axisScoresFromCenter(center: number, seed: string): number[] {
  const h = hashSeed(seed);
  const base = Math.max(22, Math.min(98, Math.round(center)));
  return APPLICANT_METRIC_LABELS.map((_, i) => {
    const d = ((h >> (i * 5)) % 19) - 9;
    return Math.max(18, Math.min(99, base + d));
  });
}

export type ApplicantBuiltMetric = {
  label: (typeof APPLICANT_METRIC_LABELS)[number];
  score: number;
};

/**
 * Overall SARA-style score plus per-axis scores (same derivation as pipeline cards).
 */
export function buildApplicantMetrics(applicant: JobApplicant): {
  potentialFit: number;
  potentialFitRaw: number;
  metrics: ApplicantBuiltMetric[];
} {
  const potentialFitRaw = pickNumber(applicant.overallMatch, 0);
  const potentialFit = Math.max(
    10,
    Math.min(99, Math.round(potentialFitRaw > 0 ? potentialFitRaw : 72)),
  );

  const communication = Math.max(
    0,
    Math.min(
      100,
      pickNumber(applicant.communicationScore, 0) ||
        Math.round(potentialFit * 0.92),
    ),
  );

  const seed = applicant.applicationId ?? applicant.id ?? applicant.fullName;
  const axisScores = axisScoresFromCenter(
    potentialFitRaw > 0 ? potentialFitRaw : 72,
    seed,
  );
  axisScores[2] = Math.round(
    axisScores[2] * 0.45 + Math.max(18, Math.min(99, communication)) * 0.55,
  );

  const metrics = APPLICANT_METRIC_LABELS.map((label, i) => ({
    label,
    score: Math.max(0, Math.min(100, Math.round(axisScores[i]))),
  }));

  return { potentialFit, potentialFitRaw, metrics };
}

/** Three bars aligned with the job role “Top candidates” row layout. */
export function buildJobRowSkillBars(applicant: JobApplicant): {
  label: string;
  pct: number;
}[] {
  const { metrics } = buildApplicantMetrics(applicant);
  return [
    { label: 'core_skills', pct: metrics[0].score },
    { label: 'communication', pct: metrics[2].score },
    { label: 'domain_knowledge', pct: metrics[1].score },
  ];
}

export function fitTierForScore(score: number): {
  label: string;
  tone: 'strong' | 'potential' | 'weak';
} {
  if (score >= 90) return { label: 'Strong Fit', tone: 'strong' };
  if (score > 50) return { label: 'Good Fit', tone: 'potential' };
  return { label: 'Needs Review', tone: 'weak' };
}
