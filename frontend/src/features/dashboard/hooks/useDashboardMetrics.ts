import { useMemo } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { useJobs } from '@/features/jobs/hooks/useJobs';
import { useQueueCandidates, type QueueCandidate } from '@/features/queue/hooks/useQueueCandidates';
import type { Job } from '@/shared/types/domain';

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

export type DashboardMetrics = {
  isLoading: boolean;
  isError: boolean;
  user: { name: string | null; firstName: string };

  openRolesCount: number;
  readyToReviewCount: number;
  agingCount: number;
  pendingHmResponses: number | null;
  decisionsThisWeek: number | null;
  avgTimeToDecisionDays: number | null;

  topUrgentCandidates: QueueCandidate[];
  pipeline: {
    applied: number;
    evaluated: number;
    ready: number;
    decided: number | null;
  };

  jobsRanked: Job[];
  readyByJob: Map<string, number>;
};

function deriveFirstName(name: string | null | undefined, email: string | null | undefined): string {
  if (name) {
    const token = name
      .trim()
      .split(/\s+/)
      .find((part) => part.length > 0);
    if (token) return token;
  }
  if (email) {
    const local = email.split('@')[0]?.trim();
    if (local) return local;
  }
  return 'there';
}

export function useDashboardMetrics(): DashboardMetrics {
  const { user } = useAuth();
  const jobsQuery = useJobs();
  const queue = useQueueCandidates();

  const isLoading = jobsQuery.isLoading || queue.isLoading;
  const isError = jobsQuery.isError || queue.isError;

  const openJobs = useMemo<Job[]>(
    () => (jobsQuery.data ?? []).filter((job) => job.status === 'open'),
    [jobsQuery.data],
  );

  const readyByJob = useMemo(() => {
    const map = new Map<string, number>();
    for (const candidate of queue.advance) {
      map.set(candidate.jobId, (map.get(candidate.jobId) ?? 0) + 1);
    }
    for (const candidate of queue.borderline) {
      map.set(candidate.jobId, (map.get(candidate.jobId) ?? 0) + 1);
    }
    return map;
  }, [queue.advance, queue.borderline]);

  const readyToReviewCount = queue.advance.length + queue.borderline.length;

  const agingCount = useMemo(() => {
    const cutoff = Date.now() - FIVE_DAYS_MS;
    let count = 0;
    const check = (candidate: QueueCandidate) => {
      if (!candidate.appliedAt) return;
      const appliedMs = new Date(candidate.appliedAt).getTime();
      if (Number.isFinite(appliedMs) && appliedMs < cutoff) count += 1;
    };
    queue.advance.forEach(check);
    queue.borderline.forEach(check);
    return count;
  }, [queue.advance, queue.borderline]);

  const topUrgentCandidates = useMemo(() => {
    const combined = [...queue.advance, ...queue.borderline];
    combined.sort((a, b) => {
      const aRaw = a.appliedAt ? new Date(a.appliedAt).getTime() : NaN;
      const bRaw = b.appliedAt ? new Date(b.appliedAt).getTime() : NaN;
      const aValid = Number.isFinite(aRaw);
      const bValid = Number.isFinite(bRaw);
      if (aValid && bValid && aRaw !== bRaw) return aRaw - bRaw;
      if (aValid !== bValid) return aValid ? -1 : 1;
      return (b.overallScore ?? 0) - (a.overallScore ?? 0);
    });
    return combined.slice(0, 5);
  }, [queue.advance, queue.borderline]);

  const pipeline = useMemo(() => {
    let applied = 0;
    let evaluated = 0;
    for (const job of openJobs) {
      applied += job.appliedCount ?? 0;
      evaluated += job.evaluatedCount ?? 0;
    }
    return {
      applied,
      evaluated,
      ready: readyToReviewCount,
      decided: null as number | null,
    };
  }, [openJobs, readyToReviewCount]);

  const jobsRanked = useMemo(() => {
    const ranked = [...openJobs];
    ranked.sort((a, b) => {
      const ra = readyByJob.get(a.id) ?? 0;
      const rb = readyByJob.get(b.id) ?? 0;
      if (rb !== ra) return rb - ra;
      const aRaw = a.createdAt ? new Date(a.createdAt).getTime() : NaN;
      const bRaw = b.createdAt ? new Date(b.createdAt).getTime() : NaN;
      const aValid = Number.isFinite(aRaw);
      const bValid = Number.isFinite(bRaw);
      if (aValid && bValid && aRaw !== bRaw) return aRaw - bRaw;
      if (aValid !== bValid) return aValid ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
    return ranked;
  }, [openJobs, readyByJob]);

  const userInfo = useMemo(
    () => ({
      name: user?.name ?? null,
      firstName: deriveFirstName(user?.name, user?.email),
    }),
    [user?.name, user?.email],
  );

  return {
    isLoading,
    isError,
    user: userInfo,
    openRolesCount: openJobs.length,
    readyToReviewCount,
    agingCount,
    pendingHmResponses: null,
    decisionsThisWeek: null,
    avgTimeToDecisionDays: null,
    topUrgentCandidates,
    pipeline,
    jobsRanked,
    readyByJob,
  };
}
