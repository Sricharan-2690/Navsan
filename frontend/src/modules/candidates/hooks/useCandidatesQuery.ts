import { useQuery } from '@tanstack/react-query';
import { fetchCandidates } from '@/modules/candidates/services/candidateService';

export function useCandidatesQuery() {
  return useQuery({
    queryKey: ['candidates'],
    queryFn: fetchCandidates,
  });
}
