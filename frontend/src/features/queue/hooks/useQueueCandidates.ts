import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { fetchJobApplicants } from '@/features/jobs/services/jobsApi';
import { useJobs } from '@/features/jobs/hooks/useJobs';
import { bucketFor, type QueueBucketKey } from '@/features/queue/utils/bucketFor';
import type { Job, JobApplicant } from '@/shared/types/domain';

export type { QueueBucketKey };

export type QueueCandidate = JobApplicant & {
  jobTitle: string;
  bucket: QueueBucketKey;
};

export function useQueueCandidates() {
  const jobsQuery = useJobs();
  const openJobs = useMemo<Job[]>(
    () => (jobsQuery.data ?? []).filter((j) => j.status === 'open'),
    [jobsQuery.data],
  );

  const applicantQueries = useQueries({
    queries: openJobs.map((job) => ({
      queryKey: ['jobs', job.id, 'applicants'],
      queryFn: () => fetchJobApplicants(job.id),
      enabled: Boolean(job.id),
      refetchInterval: 30_000,
      refetchIntervalInBackground: false,
    })),
  });

  const isLoading = jobsQuery.isLoading || applicantQueries.some((q) => q.isLoading);
  const isError = jobsQuery.isError || applicantQueries.some((q) => q.isError);

  const updatedKey = applicantQueries.map((q) => q.dataUpdatedAt ?? 0).join(',');

  const buckets = useMemo(() => {
    const advance: QueueCandidate[] = [];
    const borderline: QueueCandidate[] = [];
    const reject: QueueCandidate[] = [];
    openJobs.forEach((job, idx) => {
      const applicants = applicantQueries[idx]?.data ?? [];
      for (const applicant of applicants) {
        const bucket = bucketFor(applicant);
        if (!bucket) continue;
        const enriched: QueueCandidate = { ...applicant, jobTitle: job.title, bucket };
        if (bucket === 'advance') advance.push(enriched);
        else if (bucket === 'borderline') borderline.push(enriched);
        else reject.push(enriched);
      }
    });
    advance.sort((a, b) => (b.overallScore ?? 0) - (a.overallScore ?? 0));
    borderline.sort((a, b) => (b.overallScore ?? 0) - (a.overallScore ?? 0));
    reject.sort((a, b) => (b.overallScore ?? 0) - (a.overallScore ?? 0));
    return { advance, borderline, reject };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openJobs, updatedKey]);

  return { ...buckets, isLoading, isError };
}
