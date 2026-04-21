import { redisClient } from '../config/redis.js';
import { randomBytes } from 'crypto';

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
  return data ? JSON.parse(data) : null;
}

/**
 * Generates a secure random processing UUID.
 */
export function generateProcessingUuid(): string {
  return `proc-${randomBytes(8).toString('hex')}`;
}
