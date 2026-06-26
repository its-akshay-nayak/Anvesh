/**
 * Rate limiting public API.
 *
 * Import from here, never from sub-modules directly.
 * This keeps the internal structure refactorable without breaking callers.
 */

export type { RateLimiter, RateLimitConfig, RateLimitResult } from './types';
export { InMemoryRateLimiter } from './in-memory';
export { RedisRateLimiter, buildRedisClient } from './redis';
export { createLimiter } from './factory';
export type { LimiterBackend, LimiterOptions } from './factory';
export {
  publicChatLimiter,
  publicChatBurstLimiter,
  fileUploadLimiter,
  registrationLimiter,
  checkAll,
} from './presets';
