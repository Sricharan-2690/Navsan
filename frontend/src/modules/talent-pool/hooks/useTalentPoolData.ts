import { useCandidatesQuery } from '@/modules/candidates/hooks/useCandidatesQuery';

/** Talent pool view is candidates-only (no job listings). */
export function useTalentPoolData() {
  return useCandidatesQuery();
}
