import { Redis } from '@upstash/redis';
import type { RateLimiter, RateLimitConfig, RateLimitResult } from './types';

/**
 * Redis-backed sliding window rate limiter using Upstash.
 *
 * Suitable for: multi-replica / serverless deployments.
 * Algorithm: atomic INCR + EXPIRY — O(1) per request, no Lua scripts required.
 *
 * The window is a fixed tumbling window keyed by `<prefix>:<key>:<window_bucket>`.
 * This means at worst 2× the limit can slip through at a window boundary, which is
 * an acceptable trade-off for the O(1) complexity. For strict sliding windows, swap
 * to a sorted-set approach at the cost of higher complexity.
 */
export class RedisRateLimiter implements RateLimiter {
  private readonly redis: Redis;
  private readonly config: RateLimitConfig;
  private readonly prefix: string;

  constructor(redis: Redis, config: RateLimitConfig, prefix = 'rl') {
    this.redis = redis;
    this.config = config;
    this.prefix = prefix;
  }

  async check(key: string): Promise<RateLimitResult> {
    const { limit, windowMs } = this.config;
    const windowSec = Math.ceil(windowMs / 1000);

    // Bucket key changes every `windowMs` milliseconds — all requests in the
    // same bucket share one counter.
    const bucket = Math.floor(Date.now() / windowMs);
    const redisKey = `${this.prefix}:${key}:${bucket}`;

    // Atomic increment + set expiry on first write (pipeline = 1 RTT)
    const pipeline = this.redis.pipeline();
    pipeline.incr(redisKey);
    pipeline.expire(redisKey, windowSec * 2); // 2× TTL so the key is readable after reset
    const [count] = (await pipeline.exec()) as [number, number];

    const resetAt = (bucket + 1) * windowMs;

    return {
      success: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
      limit,
    };
  }
}

/**
 * Build a Redis client from environment variables.
 * Returns null if the required env vars are not set (graceful degradation).
 */
export function buildRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}
