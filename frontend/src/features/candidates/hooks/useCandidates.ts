import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchApplicationReport,
  fetchCandidate,
  fetchCandidates,
  patchApplicationNotes,
  postRecruiterAction,
} from '@/features/candidates/services/candidatesApi';
import { postEscalation, type EscalationPayload } from '@/features/candidates/services/escalationApi';
import type { RecruiterAction } from '@/shared/types/domain';
import { isApplicationId } from '@/shared/lib/url-guards';

export function useCandidates() {
  return useQuery({
    queryKey: ['candidates'],
    queryFn: fetchCandidates,
  });
}

export function useCandidate(candidateId?: string) {
  return useQuery({
    queryKey: ['candidates', candidateId],
    queryFn: () => fetchCandidate(candidateId!),
    enabled: Boolean(candidateId),
  });
}

export function useApplicationReport(applicationId?: string) {
  return useQuery({
    queryKey: ['applications', applicationId],
    queryFn: () => fetchApplicationReport(applicationId!),
    enabled: isApplicationId(applicationId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'processing' || status === 'screening' ? 30_000 : false;
    },
  });
}

export function useRecruiterAction(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: RecruiterAction) => postRecruiterAction(applicationId, action),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['applications', applicationId] }),
        queryClient.invalidateQueries({ queryKey: ['jobs'] }),
        queryClient.invalidateQueries({ queryKey: ['candidates'] }),
      ]);
    },
  });
}

export function useEscalateToHm(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EscalationPayload) => postEscalation(applicationId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['applications', applicationId] }),
        queryClient.invalidateQueries({ queryKey: ['jobs'] }),
        queryClient.invalidateQueries({ queryKey: ['candidates'] }),
      ]);
    },
  });
}

export function useUpdateApplicationNotes(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notes: string) => patchApplicationNotes(applicationId, notes),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['applications', applicationId] });
    },
  });
}
