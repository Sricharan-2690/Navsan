import { useQuery } from '@tanstack/react-query';
import { fetchJobFilters } from '@/modules/jobs/services/jobService';

export function useJobFiltersQuery() {
  return useQuery({
    queryKey: ['job-filters'],
    queryFn: fetchJobFilters,
    staleTime: 1000 * 60 * 30, // 30 minutes (filter options don't change often)
  });
}
