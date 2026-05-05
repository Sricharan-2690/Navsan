import { redisClient } from '../config/redis.js';
import { randomBytes } from 'crypto';
import { safeJsonParse } from './json.js';

/**
 * OTP Utilities
 */

/**
 * Generates a 6-digit OTP and stores it in Redis with 10-minute TTL.
 */
export async function generateAndStoreOTP(email: string): Promise<string> {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  await redisClient.set(`otp:${email}`, otp, 'EX', 600); // 10 minutes
  return otp;
}

/**
 * Verifies an OTP against Redis.
 * Tracks failed attempts to block brute-force attacks (max 5 per 10 mins).
 */
export async function verifyOTP(email: string, otp: string): Promise<boolean> {
  const attemptsKey = `otp_attempts:${email}`;
  const storedOtp = await redisClient.get(`otp:${email}`);

  // Check if account is locked
  const attempts = await redisClient.get(attemptsKey);
  if (attempts && parseInt(attempts) >= 5) {
    return false; // Locked — caller will receive 401
  }

  if (storedOtp === otp) {
    // Success: clear OTP and reset attempt counter
    await redisClient.del(`otp:${email}`);
    await redisClient.del(attemptsKey);
    return true;
  }

  // Failed attempt: increment counter with 10-min TTL
  await redisClient.multi()
    .incr(attemptsKey)
    .expire(attemptsKey, 600) // 10 minutes
    .exec();

  return false;
}

/**
 * Stage 2 Token Utilities
 */

/**
 * Generates a one-time-use Stage 2 token, maps it to application_id with 7-day TTL
 */
export async function generateStage2Token(applicationId: string): Promise<string> {
  const token = randomBytes(16).toString('hex');
  // Store the mapping token -> application_id
  await redisClient.set(`stage2_token:${token}`, applicationId, 'EX', 7 * 24 * 60 * 60); // 7 days
  return token;
}

/**
 * Resolves token -> application_id, but DOES NOT delete it yet (deleted after audio submission)
 */
export async function getApplicationByStage2Token(token: string): Promise<string | null> {
  return await redisClient.get(`stage2_token:${token}`);
}

/**
 * Invalidates token after successful use
 */
export async function invalidateStage2Token(token: string): Promise<void> {
  await redisClient.del(`stage2_token:${token}`);
}

/**
 * PII Masking Utilities
 */

/**
 * Stores PII data against a processing UUID in Redis with 1-hour TTL.
 */
export async function saveMaskedId(processingUuid: string, piiData: any): Promise<void> {
  await redisClient.set(
    `mask:${processingUuid}`,
    JSON.stringify(piiData),
    'EX',
    3600 // 1 hour TTL as per diagram
  );
}

/**
 * Retrieves original ID and PII from a processing UUID.
 */
export async function getMaskedId(processingUuid: string): Promise<any | null> {
  const data = await redisClient.get(`mask:${processingUuid}`);
  return safeJsonParse(data, null);
}

/**
 * Generates a secure random processing UUID.
 */
export function generateProcessingUuid(): string {
  return `proc-${randomBytes(8).toString('hex')}`;
}
