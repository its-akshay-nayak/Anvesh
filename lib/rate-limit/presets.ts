/**
 * Application-level rate limiter presets.
 *
 * Each limiter is a module-level singleton (instantiated once per process).
 * To add a new limiter, add an entry here — no changes to factory or implementations.
 *
 * Key naming conventions:
 *   chat:<sessionToken>       — public chatbot messages
 *   burst:<sessionToken>      — burst protection for same session
 *   upload:<userId>           — file uploads
 *   register:<ip>             — account registration attempts
 */

import { createLimiter } from './factory';

/**
 * Public chat: 30 messages per 60 seconds per session.
 * This is the primary rate limit applied per user session.
 */
export const publicChatLimiter = createLimiter({
  prefix: 'chat',
  limit: 30,
  windowMs: 60_000,
});

/**
 * Burst protection: max 5 messages per 10 seconds per session.
 * Applied in addition to the window limiter to catch rapid-fire spam.
 */
export const publicChatBurstLimiter = createLimiter({
  prefix: 'burst',
  limit: 5,
  windowMs: 10_000,
});

/**
 * File upload: 10 uploads per 10 minutes per user.
 */
export const fileUploadLimiter = createLimiter({
  prefix: 'upload',
  limit: 10,
  windowMs: 10 * 60_000,
});

/**
 * Registration: 5 attempts per 15 minutes per IP.
 * Slows credential stuffing without blocking legitimate users.
 */
export const registrationLimiter = createLimiter({
  prefix: 'register',
  limit: 5,
  windowMs: 15 * 60_000,
});

/**
 * Re-usable helper: run up to N limiters in parallel and return the most
 * restrictive result. Short-circuits on first failure to save Redis RTTs.
 */
export async function checkAll(
  limiters: Array<{ limiter: typeof publicChatLimiter; key: string }>,
) {
  for (const { limiter, key } of limiters) {
    const result = await limiter.check(key);
    if (!result.success) return result;
  }
  return null; // all passed
}
