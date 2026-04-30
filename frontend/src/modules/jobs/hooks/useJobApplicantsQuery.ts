import { useQuery } from '@tanstack/react-query';
import { fetchJobApplicants } from '@/modules/jobs/services/jobService';

export function useJobApplicantsQuery(jobId: string | undefined) {
  return useQuery({
    queryKey: ['jobs', jobId, 'applicants'],
    queryFn: () => fetchJobApplicants(jobId!),
    enabled: Boolean(jobId),
  });
}
