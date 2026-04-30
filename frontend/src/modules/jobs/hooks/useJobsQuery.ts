import { useQuery } from '@tanstack/react-query';
import { fetchJobs } from '@/modules/jobs/services/jobService';

export function useJobsQuery(filters?: { location?: string; department?: string }) {
  return useQuery({
    queryKey: ['jobs', filters],
    queryFn: () => fetchJobs(filters),
  });
}
