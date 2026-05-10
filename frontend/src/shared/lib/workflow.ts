export type WorkflowPhase =
  | 'stage1_in_progress'
  | 'stage1_not_progressed'
  | 'awaiting_stage2'
  | 'stage2_processing'
  | 'ready_for_review'
  | 'human_decision'
  | 'unknown';

const terminalStatuses = new Set(['shortlisted', 'rejected', 'next_stage', 'selected']);
const recruiterPipelineStatuses = new Set([
  'shortlisted',
  'technical_interview',
  'hr_round',
  'offer',
  'next_stage',
]);

export function getWorkflowPhase(status?: string | null): WorkflowPhase {
  const value = String(status ?? '').toLowerCase();
  if (value === 'submitted' || value === 'screening') return 'stage1_in_progress';
  if (value === 'screening_failed') return 'stage1_not_progressed';
  if (value === 'awaiting_audio') return 'awaiting_stage2';
  if (value === 'processing' || value === 'processing_failed') return 'stage2_processing';
  if (value === 'review_ready') return 'ready_for_review';
  if (terminalStatuses.has(value) || recruiterPipelineStatuses.has(value)) return 'human_decision';
  return 'unknown';
}

export function canTakeRecruiterDecision(status?: string | null): boolean {
  const value = String(status ?? '').toLowerCase();
  return (
    value === 'review_ready' ||
    value === 'shortlisted' ||
    value === 'technical_interview' ||
    value === 'next_stage' ||
    value === 'hr_round' ||
    value === 'offer'
  );
}

export function getApplicantWorkflowPhase(
  status?: string | null,
  stage1Score?: number | null,
  matchThreshold?: number | null,
): WorkflowPhase {
  const value = String(status ?? '').toLowerCase();
  if (
    (value === 'screening' || value === 'submitted' || value === 'rejected') &&
    stage1Score !== null &&
    stage1Score !== undefined &&
    matchThreshold !== null &&
    matchThreshold !== undefined &&
    stage1Score < matchThreshold
  ) {
    return 'stage1_not_progressed';
  }
  return getWorkflowPhase(status);
}

export function describeWorkflow(
  status?: string | null,
  stage1Score?: number | null,
  matchThreshold?: number | null,
) {
  const phase = getApplicantWorkflowPhase(status, stage1Score, matchThreshold);
  const value = String(status ?? '').toLowerCase();
  switch (phase) {
    case 'stage1_in_progress':
      return {
        label: 'Screening resume',
        detail:
          stage1Score === null || stage1Score === undefined
            ? 'Resume screen is pending.'
            : 'Resume has not advanced to the interview yet.',
      };
    case 'stage1_not_progressed':
      return {
        label: 'Resume below threshold',
        detail: 'Resume score did not meet the configured threshold. No recruiter decision is recorded yet.',
      };
    case 'awaiting_stage2':
      return {
        label: 'Awaiting interview',
        detail: 'Candidate has been invited to submit their interview audio and follow-up answers.',
      };
    case 'stage2_processing':
      if (value === 'processing_failed') {
        return {
          label: 'Interview analysis failed',
          detail: 'The AI did not finish reviewing the interview. Re-run after checking the upload or AI pipeline.',
        };
      }
      return {
        label: 'Analyzing interview',
        detail: 'Interview audio and answers are being analyzed.',
      };
    case 'ready_for_review':
      return {
        label: 'Ready for review',
        detail: 'Full AI report is available. Recruiter decision is allowed.',
      };
    case 'human_decision':
      if (value === 'shortlisted') {
        return {
          label: 'Shortlisted',
          detail: 'Candidate is shortlisted for the hiring pipeline.',
        };
      }
      if (value === 'rejected') {
        return {
          label: 'Rejected by recruiter',
          detail: 'Recruiter decided not to move this candidate forward.',
        };
      }
      if (value === 'next_stage') {
        return {
          label: 'Advanced to next stage',
          detail: 'Legacy status. Move the candidate to a named hiring round when ready.',
        };
      }
      if (value === 'technical_interview') {
        return {
          label: 'Technical interview',
          detail: 'Candidate is in the technical interview round.',
        };
      }
      if (value === 'hr_round') {
        return {
          label: 'HR round',
          detail: 'Candidate is in HR or culture-fit discussion.',
        };
      }
      if (value === 'offer') {
        return {
          label: 'Offer',
          detail: 'Candidate has reached the offer stage.',
        };
      }
      if (value === 'selected') {
        return {
          label: 'Selected',
          detail: 'Candidate has been selected.',
        };
      }
      return {
        label: 'Decision recorded',
        detail: 'Recruiter decision is complete.',
      };
    default:
      return {
        label: 'Status unknown',
        detail: 'Application status does not match the expected workflow.',
      };
  }
}
