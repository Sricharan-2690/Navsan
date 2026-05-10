import type { JobApplicant } from '@/shared/types/domain';

export type QueueBucketKey = 'advance' | 'borderline' | 'reject';

const REVIEW_STATUSES = new Set(['review_ready']);
const REJECT_STATUSES = new Set(['screening_failed']);

export function bucketFor(applicant: JobApplicant): QueueBucketKey | null {
  if (REJECT_STATUSES.has(applicant.status)) return 'reject';
  if (!REVIEW_STATUSES.has(applicant.status)) return null;
  const score = applicant.overallScore ?? applicant.stage1Score;
  if (score == null) return 'borderline';
  if (score >= 85) return 'advance';
  if (score >= 70) return 'borderline';
  return 'reject';
}
