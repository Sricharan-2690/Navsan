import { useQuery } from '@tanstack/react-query';
import { fetchApplicationProfile } from '@/modules/candidates/services/candidateService';

export function useApplicationProfileQuery(applicationId: string | undefined) {
  return useQuery({
    queryKey: ['applications', applicationId, 'profile'],
    queryFn: () => fetchApplicationProfile(applicationId!),
    enabled: Boolean(applicationId),
  });
}
