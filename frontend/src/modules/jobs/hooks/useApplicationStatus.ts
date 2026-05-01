import { useQuery } from '@tanstack/react-query';
import {
  fetchApplicationStatus,
  type ApplicationStatus,
} from '@/modules/jobs/services/applicationStatusService';

// Candidate-side public endpoint is rate-limited; 5s polling hammered it.
// 20s is friendly to the rate limiter while still feeling responsive — Stage 2
// processing typically takes 30-90s end-to-end.
const CANDIDATE_STATUS_POLL_MS = 20_000;

const TERMINAL_STATUSES = new Set([
  'review_ready',
  'rejected',
  'screening_failed',
  'hired',
  'withdrawn',
]);

/**
 * Polls while the application is still being processed; stops once the
 * backend reports a terminal status.
 */
export function useApplicationStatus(applicationId: string | undefined) {
  return useQuery<ApplicationStatus>({
    queryKey: ['applications', applicationId, 'status'],
    queryFn: () => fetchApplicationStatus(applicationId!),
    enabled: Boolean(applicationId?.trim()),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && TERMINAL_STATUSES.has(status)) return false;
      return CANDIDATE_STATUS_POLL_MS;
    },
    refetchIntervalInBackground: false,
  });
}
