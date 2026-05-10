import type { JobApplicant } from '@/shared/types/domain';

export type QueueBucketKey = 'advance' | 'borderline' | 'in_progress' | 'reject';

const TERMINAL_REJECT_STATUSES = new Set(['screening_failed', 'rejected', 'processing_failed']);
const REVIEW_READY_STATUSES = new Set(['review_ready']);

// Always returns a bucket — never null.
export function bucketFor(applicant: JobApplicant): QueueBucketKey {
  if (TERMINAL_REJECT_STATUSES.has(applicant.status)) return 'reject';
  if (!REVIEW_READY_STATUSES.has(applicant.status)) return 'in_progress';
  const score = applicant.overallScore ?? applicant.stage1Score;
  if (score == null) return 'borderline';
  if (score >= 85) return 'advance';
  if (score >= 70) return 'borderline';
  return 'reject';
}
