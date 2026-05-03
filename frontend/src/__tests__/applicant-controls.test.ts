import { describe, expect, it } from 'vitest';
import { filterAndSortApplicants } from '@/features/jobs/services/applicantControls';
import type { JobApplicant } from '@/shared/types/domain';

const applicants: JobApplicant[] = [
  {
    id: 'app-1',
    applicationId: 'app-1',
    jobId: 'job-1',
    name: 'Low Stage 1',
    email: 'low@example.com',
    status: 'rejected',
    stage1Score: 31,
    overallScore: null,
    appliedAt: '2026-05-02T08:00:00Z',
  },
  {
    id: 'app-2',
    applicationId: 'app-2',
    jobId: 'job-1',
    name: 'Ready',
    email: 'ready@example.com',
    status: 'review_ready',
    stage1Score: 82,
    overallScore: 76,
    appliedAt: '2026-05-01T08:00:00Z',
  },
  {
    id: 'app-3',
    applicationId: 'app-3',
    jobId: 'job-1',
    name: 'Human Rejected',
    email: 'rejected@example.com',
    status: 'rejected',
    stage1Score: 92,
    overallScore: 55,
    appliedAt: '2026-04-30T08:00:00Z',
  },
  {
    id: 'app-4',
    applicationId: 'app-4',
    jobId: 'job-1',
    name: 'Technical Round',
    email: 'technical@example.com',
    status: 'technical_interview',
    stage1Score: 88,
    overallScore: 84,
    appliedAt: '2026-05-03T08:00:00Z',
  },
];

describe('applicant controls', () => {
  it('separates Stage 1 non-progressed candidates from recruiter rejections', () => {
    expect(filterAndSortApplicants(applicants, {
      filter: 'stage1_not_progressed',
      sort: 'applied_desc',
      matchThreshold: 60,
    }).map((applicant) => applicant.applicationId)).toEqual(['app-1']);

    expect(filterAndSortApplicants(applicants, {
      filter: 'rejected',
      sort: 'applied_desc',
      matchThreshold: 60,
    }).map((applicant) => applicant.applicationId)).toEqual(['app-3']);
  });

  it('sorts scores with pending values last', () => {
    expect(filterAndSortApplicants(applicants, {
      filter: 'all',
      sort: 'overall_desc',
      matchThreshold: 60,
    }).map((applicant) => applicant.applicationId)).toEqual(['app-4', 'app-2', 'app-3', 'app-1']);
  });

  it('filters named hiring rounds', () => {
    expect(filterAndSortApplicants(applicants, {
      filter: 'technical_interview',
      sort: 'applied_desc',
      matchThreshold: 60,
    }).map((applicant) => applicant.applicationId)).toEqual(['app-4']);
  });
});
