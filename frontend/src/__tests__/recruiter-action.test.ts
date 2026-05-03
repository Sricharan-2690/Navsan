import { describe, expect, it } from 'vitest';
import { buildRecruiterActionRequest } from '@/features/candidates/services/candidatesApi';

describe('recruiter action request', () => {
  it('posts the backend action shape without empty reason text', () => {
    expect(buildRecruiterActionRequest({ action: 'shortlisted', reason: ' Strong match ' })).toEqual({
      action: 'shortlisted',
      reason: 'Strong match',
    });
    expect(buildRecruiterActionRequest({ action: 'rejected', reason: '   ' })).toEqual({
      action: 'rejected',
      reason: undefined,
    });
  });
});
