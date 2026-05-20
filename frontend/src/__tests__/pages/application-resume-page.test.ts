import { describe, expect, it } from 'vitest';
import { isApplicationId } from '@/shared/lib/url-guards';

/**
 * ApplicationResumePage route contract (LLD: recruiter-facing pages under pages/).
 * Full render tests belong in E2E; here we guard the resume route param shape.
 */
describe('ApplicationResumePage route contract', () => {
  it('accepts a valid application id in the resume viewer path (positive)', () => {
    expect(isApplicationId('66666666-6666-6666-6666-666666666669')).toBe(true);
  });

  it('rejects legacy blob_url placeholders in the resume viewer path (negative)', () => {
    expect(isApplicationId('blob_url_9')).toBe(false);
  });
});
