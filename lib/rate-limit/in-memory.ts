import type { RateLimiter, RateLimitConfig, RateLimitResult } from './types';

interface SlidingWindow {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding window rate limiter.
 *
 * Suitable for: single-instance deployments, local development, testing.
 * Limitation: does NOT share state across multiple server replicas (scale-out).
 * → Switch to RedisRateLimiter for horizontal scaling.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, SlidingWindow>();
  private readonly config: RateLimitConfig;
  private pruneTimer: ReturnType<typeof setInterval> | null = null;

  constructor(config: RateLimitConfig) {
    this.config = config;
    // Prune expired windows every 5 min to prevent memory leaks
    this.pruneTimer = setInterval(() => this.prune(), 5 * 60 * 1000);
    // Allow Node.js to exit even if this timer is still active
    if (this.pruneTimer?.unref) this.pruneTimer.unref();
  }

  async check(key: string): Promise<RateLimitResult> {
    const now = Date.now();
    const { limit, windowMs } = this.config;
    let win = this.windows.get(key);

    if (!win || win.resetAt <= now) {
      win = { count: 1, resetAt: now + windowMs };
      this.windows.set(key, win);
    } else {
      win.count += 1;
    }

    return {
      success: win.count <= limit,
      remaining: Math.max(0, limit - win.count),
      resetAt: win.resetAt,
      limit,
    };
  }

  private prune() {
    const now = Date.now();
    for (const [key, win] of this.windows) {
      if (win.resetAt <= now) this.windows.delete(key);
    }
  }

  /** Call in tests or graceful shutdown to avoid open handles */
  destroy() {
    if (this.pruneTimer) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = null;
    }
  }
}
