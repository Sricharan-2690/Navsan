import axios from 'axios';
import { envConfig } from '../config/env.js';

const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
const RECAPTCHA_PLACEHOLDER_PATTERNS = [
  /^placeholder$/i,
  /^changeme$/i,
  /^replace[-_\s]?me$/i,
  /^your[-_\s]?recaptcha[-_\s]?secret[-_\s]?key$/i,
];

type VerifyRecaptchaOptions = {
  expectedAction?: string;
  remoteIp?: string;
};

function normalizeRecaptchaSecretKey(secretKey: string | null | undefined): string {
  const normalized = (secretKey ?? '').trim();
  if (!normalized) {
    return '';
  }

  return RECAPTCHA_PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(normalized)) ? '' : normalized;
}

/**
 * Verifies a Google reCAPTCHA v3 token.
 * In development, a configured test token can be accepted when the secret key is intentionally absent.
 */
export async function verifyRecaptcha(token: string, options: VerifyRecaptchaOptions = {}): Promise<boolean> {
  const secretKey = normalizeRecaptchaSecretKey(envConfig.RECAPTCHA_SECRET_KEY);
  const normalizedToken = (token ?? '').trim();
  const expectedAction = options.expectedAction?.trim();
  const remoteIp = options.remoteIp?.trim();
  const minScore = Number.isFinite(envConfig.RECAPTCHA_MIN_SCORE) ? envConfig.RECAPTCHA_MIN_SCORE : 0.5;

  if (!normalizedToken) {
    console.warn('[reCAPTCHA] Token missing.');
    return false;
  }

  if (!secretKey) {
    if (envConfig.ALLOW_DEV_AUTH && normalizedToken === 'test_token') {
      console.warn('[reCAPTCHA] Dev test token accepted because ALLOW_DEV_AUTH is enabled and the secret key is intentionally absent.');
      return true;
    }

    if (envConfig.NODE_ENV === 'production') {
      console.error('[reCAPTCHA] Secret key missing in production!');
      return false;
    }

    console.warn('[reCAPTCHA] Secret key missing. Only the explicit dev test token is accepted when ALLOW_DEV_AUTH is enabled.');
    return false;
  }

  try {
    const payload = new URLSearchParams({
      secret: secretKey,
      response: normalizedToken,
    });

    if (remoteIp) {
      payload.set('remoteip', remoteIp);
    }

    const response = await axios.post(
      RECAPTCHA_VERIFY_URL,
      payload,
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    );

    const { success, score, action } = response.data ?? {};

    if (!success) {
      console.warn('[reCAPTCHA] Verification failed with a negative success response.');
      return false;
    }

    if (expectedAction && action !== expectedAction) {
      console.warn(`[reCAPTCHA] Action mismatch. Expected: ${expectedAction}, Received: ${action}`);
      return false;
    }

    if (typeof score === 'number' && score < minScore) {
      console.warn(`[reCAPTCHA] Verification failed. Success: ${success}, Score: ${score}`);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[reCAPTCHA] API call failed:', error);
    return false;
  }
}
