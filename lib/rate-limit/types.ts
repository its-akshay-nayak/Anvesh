/**
 * Rate Limiter abstraction layer.
 *
 * SOLID principles applied:
 *   S — Each class/file has one purpose (check rate, store state, wire things up)
 *   O — New backends (e.g. DynamoDB) extend this without touching callers
 *   L — InMemoryRateLimiter and RedisRateLimiter are drop-in substitutes
 *   I — Callers only see `check()`; storage details are hidden
 *   D — All consumers import RateLimiter (interface), not a concrete class
 */

export interface RateLimitResult {
  /** Whether the request should be allowed */
  success: boolean;
  /** Remaining allowed requests in the current window */
  remaining: number;
  /** Epoch ms when the current window resets */
  resetAt: number;
  /** Total limit for this window */
  limit: number;
}

export interface RateLimitConfig {
  /** Max requests per window */
  limit: number;
  /** Window size in milliseconds */
  windowMs: number;
}

/**
 * The only surface area consumers ever touch.
 * Concrete implementations must be functionally interchangeable (LSP).
 */
export interface RateLimiter {
  /**
   * @param key    Unique identifier (IP, session token, user ID…)
   * @returns      Result indicating whether to allow or reject the request
   */
  check(key: string): Promise<RateLimitResult>;
}
