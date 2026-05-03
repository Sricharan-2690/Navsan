import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { closeJob, fetchJob, fetchJobApplicants, fetchJobs, type JobFilters } from '@/features/jobs/services/jobsApi';

export function useJobs(filters?: JobFilters) {
  return useQuery({
    queryKey: ['jobs', filters],
    queryFn: () => fetchJobs(filters),
  });
}

export function useJob(jobId?: string) {
  return useQuery({
    queryKey: ['jobs', jobId],
    queryFn: () => fetchJob(jobId!),
    enabled: Boolean(jobId),
  });
}

export function useJobApplicants(jobId?: string) {
  return useQuery({
    queryKey: ['jobs', jobId, 'applicants'],
    queryFn: () => fetchJobApplicants(jobId!),
    enabled: Boolean(jobId),
    refetchInterval: 30_000,
  });
}

export function useCloseJob(jobId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => closeJob(jobId!),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['jobs'] }),
        queryClient.invalidateQueries({ queryKey: ['jobs', jobId] }),
      ]);
    },
  });
}
