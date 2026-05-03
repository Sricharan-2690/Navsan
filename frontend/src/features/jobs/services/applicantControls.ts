import type { JobApplicant } from '@/shared/types/domain';
import { getApplicantWorkflowPhase, type WorkflowPhase } from '@/shared/lib/workflow';

export type ApplicantFilter =
  | 'all'
  | WorkflowPhase
  | 'shortlisted'
  | 'technical_interview'
  | 'hr_round'
  | 'offer'
  | 'rejected'
  | 'next_stage'
  | 'selected';

export type ApplicantSort =
  | 'applied_desc'
  | 'applied_asc'
  | 'stage1_desc'
  | 'stage1_asc'
  | 'overall_desc'
  | 'overall_asc';

export const applicantFilterOptions: Array<{ value: ApplicantFilter; label: string }> = [
  { value: 'all', label: 'All applicants' },
  { value: 'stage1_in_progress', label: 'Stage 1 screening' },
  { value: 'stage1_not_progressed', label: 'Did not progress in Stage 1' },
  { value: 'awaiting_stage2', label: 'Awaiting Stage 2' },
  { value: 'stage2_processing', label: 'Stage 2 processing' },
  { value: 'ready_for_review', label: 'Ready for review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'technical_interview', label: 'Technical interview' },
  { value: 'hr_round', label: 'HR round' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected by recruiter' },
  { value: 'selected', label: 'Selected' },
];

export const applicantSortOptions: Array<{ value: ApplicantSort; label: string }> = [
  { value: 'applied_desc', label: 'Newest applied' },
  { value: 'applied_asc', label: 'Oldest applied' },
  { value: 'stage1_desc', label: 'Stage 1 score high to low' },
  { value: 'stage1_asc', label: 'Stage 1 score low to high' },
  { value: 'overall_desc', label: 'Overall score high to low' },
  { value: 'overall_asc', label: 'Overall score low to high' },
];

function phaseFor(applicant: JobApplicant, matchThreshold?: number | null) {
  return getApplicantWorkflowPhase(applicant.status, applicant.stage1Score, matchThreshold);
}

function matchesFilter(applicant: JobApplicant, filter: ApplicantFilter, matchThreshold?: number | null) {
  if (filter === 'all') return true;

  const status = applicant.status.toLowerCase();
  const phase = phaseFor(applicant, matchThreshold);

  if (filter === 'shortlisted' || filter === 'technical_interview' || filter === 'hr_round' || filter === 'offer' || filter === 'next_stage' || filter === 'selected') {
    return status === filter;
  }

  if (filter === 'rejected') {
    return status === 'rejected' && phase !== 'stage1_not_progressed';
  }

  return phase === filter;
}

function scoreValue(value?: number | null, direction: 'asc' | 'desc' = 'desc') {
  if (value === null || value === undefined) return direction === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  return value;
}

function dateValue(value?: string | null, direction: 'asc' | 'desc' = 'desc') {
  if (!value) return direction === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return direction === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  return timestamp;
}

export function filterAndSortApplicants(
  applicants: JobApplicant[],
  options: {
    filter: ApplicantFilter;
    sort: ApplicantSort;
    matchThreshold?: number | null;
  },
) {
  const filtered = applicants.filter((applicant) => matchesFilter(applicant, options.filter, options.matchThreshold));

  return [...filtered].sort((a, b) => {
    switch (options.sort) {
      case 'applied_asc':
        return dateValue(a.appliedAt, 'asc') - dateValue(b.appliedAt, 'asc');
      case 'stage1_desc':
        return scoreValue(b.stage1Score, 'desc') - scoreValue(a.stage1Score, 'desc');
      case 'stage1_asc':
        return scoreValue(a.stage1Score, 'asc') - scoreValue(b.stage1Score, 'asc');
      case 'overall_desc':
        return scoreValue(b.overallScore, 'desc') - scoreValue(a.overallScore, 'desc');
      case 'overall_asc':
        return scoreValue(a.overallScore, 'asc') - scoreValue(b.overallScore, 'asc');
      case 'applied_desc':
      default:
        return dateValue(b.appliedAt, 'desc') - dateValue(a.appliedAt, 'desc');
    }
  });
}
