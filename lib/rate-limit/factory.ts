/**
 * RateLimiterFactory — creates the right implementation based on environment.
 *
 * Strategy:
 *   1. If UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set → Redis (production)
 *   2. Otherwise → in-memory (development / single-instance)
 *
 * Callers never know which backend is active.
 * To add a new backend (e.g. DynamoDB, Dragonfly), create a new class that
 * implements RateLimiter, then add a branch in `createLimiter()` — zero changes
 * to existing code (Open/Closed Principle).
 */

import type { RateLimiter, RateLimitConfig } from './types';
import { InMemoryRateLimiter } from './in-memory';
import { RedisRateLimiter, buildRedisClient } from './redis';

export type LimiterBackend = 'auto' | 'redis' | 'memory';

export interface LimiterOptions extends RateLimitConfig {
  /** Key namespace prefix — prevents collisions between different limiters */
  prefix: string;
  /** Force a specific backend (useful in tests) */
  backend?: LimiterBackend;
}

/**
 * Returns the appropriate RateLimiter for the current runtime environment.
 * The result should be stored in a module-level variable (instantiated once).
 */
export function createLimiter(options: LimiterOptions): RateLimiter {
  const { limit, windowMs, prefix, backend = 'auto' } = options;

  if (backend === 'memory') {
    return new InMemoryRateLimiter({ limit, windowMs });
  }

  if (backend === 'redis') {
    const redis = buildRedisClient();
    if (!redis) throw new Error('Redis env vars not set but backend="redis" was forced');
    return new RedisRateLimiter(redis, { limit, windowMs }, prefix);
  }

  // auto: prefer Redis when configured, fall back gracefully
  const redis = buildRedisClient();
  if (redis) {
    const isEdge = process.env.NEXT_RUNTIME === 'edge';
    if (!isEdge) {
      console.info(`[rate-limit] Using Redis backend for "${prefix}"`);
    }
    return new RedisRateLimiter(redis, { limit, windowMs }, prefix);
  }

  console.info(`[rate-limit] Redis not configured — using in-memory backend for "${prefix}"`);
  return new InMemoryRateLimiter({ limit, windowMs });
}
