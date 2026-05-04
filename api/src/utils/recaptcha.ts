import axios from 'axios';
import { envConfig } from '../config/env.js';

/**
 * Verifies a Google reCAPTCHA v3 token.
 * In development, if RECAPTCHA_SECRET_KEY is missing, it returns true.
 */
export async function verifyRecaptcha(token: string): Promise<boolean> {
  const secretKey = envConfig.RECAPTCHA_SECRET_KEY;
  const normalizedToken = token.trim();

  if (envConfig.ALLOW_DEV_AUTH && normalizedToken === 'test_token') {
    console.warn('[reCAPTCHA] Dev test token accepted because ALLOW_DEV_AUTH is enabled.');
    return true;
  }

  if (!secretKey) {
    if (envConfig.NODE_ENV === 'production') {
      console.error('[reCAPTCHA] Secret key missing in production!');
      return false;
    }
    console.warn('[reCAPTCHA] Secret key missing, skipping verification as per dev mode config.');
    return true;
  }

  try {
    const response = await axios.post(
      `https://www.google.com/recaptcha/api/siteverify?secret=${secretKey}&response=${normalizedToken}`
    );

    const { success, score } = response.data;

    // For v3, we check success and typically a score threshold (e.g., 0.5)
    // The user's diagram specifies a score of 0.9 was returned in their example.
    if (!success || (score !== undefined && score < 0.5)) {
      console.warn(`[reCAPTCHA] Verification failed. Success: ${success}, Score: ${score}`);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[reCAPTCHA] API call failed:', error);
    return false;
  }
}
