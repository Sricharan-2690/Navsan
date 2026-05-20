import { describe, expect, it } from 'vitest';
import { getResumeErrorMessage, looksLikeAzureXml } from '@/shared/lib/resume-errors';

describe('Resume error messages for hiring managers', () => {
  describe('getResumeErrorMessage', () => {
    it('returns friendly copy for RESUME_NOT_FOUND (positive)', () => {
      const message = getResumeErrorMessage('RESUME_NOT_FOUND');
      expect(message).toContain('no longer available');
      expect(message).not.toContain('<Error>');
    });

    it('returns friendly copy for RESUME_MISSING (positive)', () => {
      const message = getResumeErrorMessage('RESUME_MISSING');
      expect(message).toContain('not uploaded');
    });

    it('returns friendly copy for RESUME_STORAGE_UNAVAILABLE (neutral)', () => {
      const message = getResumeErrorMessage('RESUME_STORAGE_UNAVAILABLE');
      expect(message).toContain('temporarily unavailable');
    });

    it('uses API message when code is unknown but message is not XML (neutral)', () => {
      expect(getResumeErrorMessage(undefined, 'Custom recruiter-safe message')).toBe(
        'Custom recruiter-safe message',
      );
    });

    it('falls back when code is unknown and message looks like Azure XML (negative)', () => {
      const xml = '<Error><Code>ResourceNotFound</Code></Error>';
      const message = getResumeErrorMessage(undefined, xml);
      expect(message).not.toContain('ResourceNotFound');
      expect(message).toContain('could not display this resume');
    });

    it('falls back to default when code and message are absent (negative)', () => {
      expect(getResumeErrorMessage()).toContain('could not display this resume');
    });
  });

  describe('looksLikeAzureXml', () => {
    it('detects Azure XML error pages (positive)', () => {
      expect(looksLikeAzureXml('<Error><Code>PublicAccessNotPermitted</Code></Error>')).toBe(true);
      expect(looksLikeAzureXml('This XML file does not appear to have any style information')).toBe(
        true,
      );
    });

    it('does not flag normal API JSON errors (negative)', () => {
      expect(looksLikeAzureXml('Resume viewing is temporarily unavailable.')).toBe(false);
    });
  });
});
