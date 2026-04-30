import type { Candidate, JobApplicant } from '@/modules/candidates/types';

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i);
  }
  return Math.abs(h);
}

const SKILL_TAGS = [
  'DESIGN SYSTEMS',
  'USER RESEARCH',
  'PROTOTYPING',
  'COLLABORATION',
  'FIGMA',
  'REACT',
  'DATA ANALYSIS',
  'STAKEHOLDER MGMT',
];

/**
 * Builds a {@link JobApplicant}-shaped model from a list {@link Candidate}
 * so the same pipeline card UI can be used without a job context.
 */
export function enrichCandidateForPipelineCard(c: Candidate): JobApplicant {
  const h = hashString(c.id);
  const skills = [
    SKILL_TAGS[h % SKILL_TAGS.length],
    SKILL_TAGS[(h >> 4) % SKILL_TAGS.length],
    SKILL_TAGS[(h >> 8) % SKILL_TAGS.length],
  ];
  return {
    id: c.id,
    jobId: 'talent-pool',
    fullName: c.fullName,
    roleTitle: c.headline,
    yearsExperience: c.yearsExperience,
    cardStatus: h % 3 === 0 ? 'active_now' : 'under_review',
    skills,
    overallMatch: 82 + (h % 17),
    communicationScore: 74 + (h % 22),
  };
}
