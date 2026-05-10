import { describe, expect, it } from 'vitest';
import {
  canTakeRecruiterDecision,
  describeWorkflow,
  getApplicantWorkflowPhase,
} from '@/shared/lib/workflow';

describe('workflow helpers', () => {
  it('marks resumes below threshold as not progressed without recruiter decision', () => {
    expect(getApplicantWorkflowPhase('screening', 42, 60)).toBe('stage1_not_progressed');
    expect(describeWorkflow('screening', 42, 60)).toMatchObject({
      label: 'Resume below threshold',
    });
    expect(describeWorkflow('rejected', 42, 60)).toMatchObject({
      label: 'Resume below threshold',
    });
  });

  it('uses HR-friendly labels (not internal Stage 1/2 jargon) across all phases', () => {
    // Resume tier
    expect(describeWorkflow('submitted')).toMatchObject({ label: 'Screening resume' });
    expect(describeWorkflow('screening')).toMatchObject({ label: 'Screening resume' });
    // Interview tier
    expect(describeWorkflow('awaiting_audio')).toMatchObject({ label: 'Awaiting interview' });
    expect(describeWorkflow('processing')).toMatchObject({ label: 'Analyzing interview' });
    expect(describeWorkflow('processing_failed')).toMatchObject({ label: 'Interview analysis failed' });
    // Recruiter tier
    expect(describeWorkflow('review_ready')).toMatchObject({ label: 'Ready for review' });
    expect(describeWorkflow('shortlisted')).toMatchObject({ label: 'Shortlisted' });
    expect(describeWorkflow('technical_interview')).toMatchObject({ label: 'Technical interview' });
    expect(describeWorkflow('hr_round')).toMatchObject({ label: 'HR round' });
    expect(describeWorkflow('offer')).toMatchObject({ label: 'Offer' });
    expect(describeWorkflow('selected')).toMatchObject({ label: 'Selected' });
    expect(describeWorkflow('rejected')).toMatchObject({ label: 'Rejected by recruiter' });
  });

  it('never leaks "Stage 1" or "Stage 2" jargon in any HR-facing label or detail', () => {
    const statuses = [
      'submitted',
      'screening',
      'screening_failed',
      'awaiting_audio',
      'processing',
      'processing_failed',
      'review_ready',
      'shortlisted',
      'technical_interview',
      'next_stage',
      'hr_round',
      'offer',
      'selected',
      'rejected',
    ];
    for (const status of statuses) {
      const { label, detail } = describeWorkflow(status);
      expect(label, `label for ${status}`).not.toMatch(/stage\s*[12]/i);
      expect(detail, `detail for ${status}`).not.toMatch(/stage\s*[12]/i);
    }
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
