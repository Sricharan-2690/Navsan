import { useQuery } from '@tanstack/react-query';
import { fetchJobById } from '@/modules/jobs/services/jobService';

export function useJobQuery(jobId: string | undefined) {
  return useQuery({
    queryKey: ['jobs', jobId],
    queryFn: () => fetchJobById(jobId!),
    enabled: Boolean(jobId),
  });
}
