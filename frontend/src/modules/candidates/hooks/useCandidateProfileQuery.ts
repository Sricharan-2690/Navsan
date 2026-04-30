import { useQuery } from '@tanstack/react-query';
import { fetchCandidateProfile } from '@/modules/candidates/services/candidateService';

export function useCandidateProfileQuery(candidateId: string | undefined) {
  return useQuery({
    queryKey: ['candidates', candidateId, 'profile'],
    queryFn: () => fetchCandidateProfile(candidateId!),
    enabled: Boolean(candidateId),
  });
}
