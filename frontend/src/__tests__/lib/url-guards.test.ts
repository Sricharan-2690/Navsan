import { describe, expect, it } from 'vitest';
import { isAbsoluteHttpUrl, isApplicationId } from '@/shared/lib/url-guards';

const VALID_APPLICATION_ID = '66666666-6666-6666-6666-666666666669';

describe('Recruiter route and resume URL guards', () => {
  describe('isApplicationId', () => {
    it('accepts a canonical application UUID (positive)', () => {
      expect(isApplicationId(VALID_APPLICATION_ID)).toBe(true);
    });

    it('accepts uppercase UUID characters (edge)', () => {
      expect(isApplicationId('AAAAAAAA-BBBB-BBBB-BBBB-CCCCCCCCCCCC')).toBe(true);
    });

    it('rejects legacy seed placeholders such as blob_url_9 (negative)', () => {
      expect(isApplicationId('blob_url_9')).toBe(false);
    });

    it('rejects undefined and empty route params (negative)', () => {
      expect(isApplicationId(undefined)).toBe(false);
      expect(isApplicationId('')).toBe(false);
    });

    it('rejects partial UUID strings (edge)', () => {
      expect(isApplicationId('66666666-6666')).toBe(false);
    });

    it('rejects arbitrary slug text (neutral)', () => {
      expect(isApplicationId('william-brown')).toBe(false);
    });
  });

  describe('isAbsoluteHttpUrl', () => {
    it('accepts https resume URLs including SAS query strings (positive)', () => {
      const signedResume =
        'https://devtbstorage.blob.core.windows.net/talentbridge/tenant/job/resume/file.pdf?sv=2022-11-02&sig=abc';
      expect(isAbsoluteHttpUrl(signedResume)).toBe(true);
    });

    it('accepts plain https blob URLs without SAS (positive)', () => {
      expect(
        isAbsoluteHttpUrl(
          'https://devtbstorage.blob.core.windows.net/talentbridge/tenant/job/resume/file.pdf',
        ),
      ).toBe(true);
    });

    it('accepts http URLs (neutral)', () => {
      expect(isAbsoluteHttpUrl('http://localhost/file.pdf')).toBe(true);
    });

    it('rejects legacy seed placeholders that would navigate relatively (negative)', () => {
      expect(isAbsoluteHttpUrl('blob_url_9')).toBe(false);
    });

    it('rejects relative paths and bare filenames (negative)', () => {
      expect(isAbsoluteHttpUrl('resume/william_brown_resume.pdf')).toBe(false);
      expect(isAbsoluteHttpUrl('william_brown_resume.pdf')).toBe(false);
    });

    it('rejects null, undefined, and blank values (negative)', () => {
      expect(isAbsoluteHttpUrl(null)).toBe(false);
      expect(isAbsoluteHttpUrl(undefined)).toBe(false);
      expect(isAbsoluteHttpUrl('   ')).toBe(false);
    });

    it('rejects non-http schemes such as mailto (edge)', () => {
      expect(isAbsoluteHttpUrl('mailto:candidate@example.com')).toBe(false);
    });
  });
});
