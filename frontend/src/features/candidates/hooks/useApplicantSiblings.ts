import { useMemo } from 'react';
import { useJobApplicants } from '@/features/jobs/hooks/useJobs';
import type { JobApplicant } from '@/shared/types/domain';

export type SiblingNav = {
  prev: JobApplicant | null;
  next: JobApplicant | null;
  position: number;
  total: number;
};

export function useApplicantSiblings(jobId?: string, applicationId?: string): SiblingNav {
  const { data } = useJobApplicants(jobId);
  const list = data ?? [];
  const idsSignature = list.map((a) => a.applicationId).join(',');
  return useMemo<SiblingNav>(() => {
    if (!applicationId) return { prev: null, next: null, position: 0, total: list.length };
    const idx = list.findIndex((a) => a.applicationId === applicationId);
    if (idx === -1) return { prev: null, next: null, position: 0, total: list.length };
    return {
      prev: idx > 0 ? list[idx - 1] : null,
      next: idx < list.length - 1 ? list[idx + 1] : null,
      position: idx + 1,
      total: list.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsSignature, applicationId]);
}
