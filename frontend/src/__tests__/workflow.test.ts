import { describe, expect, it } from 'vitest';
import {
  canTakeRecruiterDecision,
  describeWorkflow,
  getApplicantWorkflowPhase,
} from '@/shared/lib/workflow';

describe('workflow helpers', () => {
  it('marks low Stage 1 screening candidates as not progressed without recruiter decision', () => {
    expect(getApplicantWorkflowPhase('screening', 42, 60)).toBe('stage1_not_progressed');
    expect(describeWorkflow('screening', 42, 60)).toMatchObject({
      label: 'Did not progress in Stage 1',
    });
    expect(describeWorkflow('rejected', 42, 60)).toMatchObject({
      label: 'Did not progress in Stage 1',
    });
  });

  it('allows recruiter actions only after the full report enters hiring pipeline', () => {
    expect(canTakeRecruiterDecision('screening')).toBe(false);
    expect(canTakeRecruiterDecision('awaiting_audio')).toBe(false);
    expect(canTakeRecruiterDecision('processing')).toBe(false);
    expect(canTakeRecruiterDecision('review_ready')).toBe(true);
    expect(canTakeRecruiterDecision('shortlisted')).toBe(true);
    expect(canTakeRecruiterDecision('technical_interview')).toBe(true);
    expect(canTakeRecruiterDecision('next_stage')).toBe(true);
    expect(canTakeRecruiterDecision('hr_round')).toBe(true);
    expect(canTakeRecruiterDecision('offer')).toBe(true);
    expect(canTakeRecruiterDecision('selected')).toBe(false);
  });
});
