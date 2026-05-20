import { describe, expect, it } from 'vitest';
import { getResumeErrorMessage } from '@/shared/lib/resume-errors';

/**
 * Mirrors fetchApplicationResume error parsing without HTTP.
 * Keeps recruiter-facing messages stable when API returns JSON error bodies.
 */
async function resumeErrorFromJsonBody(
  body: Record<string, unknown>,
  status = 404,
): Promise<{ message: string; status?: number }> {
  const code = typeof body.code === 'string' ? body.code : undefined;
  const apiMessage = typeof body.error === 'string' ? body.error : undefined;
  return {
    message: getResumeErrorMessage(code, apiMessage),
    status,
  };
}

describe('Resume API error handling', () => {
  it('maps RESUME_NOT_FOUND JSON to hiring-manager copy (positive)', async () => {
    const result = await resumeErrorFromJsonBody({
      code: 'RESUME_NOT_FOUND',
      error: 'This resume file could not be found.',
    });
    expect(result.message).toContain('no longer available');
  });

  it('maps RESUME_MISSING JSON to hiring-manager copy (positive)', async () => {
    const result = await resumeErrorFromJsonBody({
      code: 'RESUME_MISSING',
      error: 'This candidate has not uploaded a resume yet.',
    });
    expect(result.message).toContain('not uploaded');
  });

  it('maps RESUME_STORAGE_UNAVAILABLE to service message (neutral)', async () => {
    const result = await resumeErrorFromJsonBody(
      {
        code: 'RESUME_STORAGE_UNAVAILABLE',
        error: 'Resume viewing is temporarily unavailable.',
      },
      503,
    );
    expect(result.message).toContain('temporarily unavailable');
    expect(result.status).toBe(503);
  });

  it('maps unknown codes through safe default (negative)', async () => {
    const result = await resumeErrorFromJsonBody({
      code: 'UNKNOWN_CODE',
      error: 'something broke',
    });
    expect(result.message).toBe('something broke');
  });
});
