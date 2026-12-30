export interface RateLimitRule {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  check(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
    const cutoff = now - rule.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);

    if (active.length >= rule.maxRequests) {
      const oldest = active[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + rule.windowMs - now) / 1000));
      this.buckets.set(key, active);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec,
      };
    }

    active.push(now);
    this.buckets.set(key, active);

    // Opportunistic cleanup to keep memory bounded in long-lived containers.
    if (this.buckets.size > 2000) {
      for (const [k, vals] of this.buckets.entries()) {
        const filtered = vals.filter((ts) => ts > cutoff);
        if (filtered.length === 0) {
          this.buckets.delete(k);
        } else {
          this.buckets.set(k, filtered);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, rule.maxRequests - active.length),
      retryAfterSec: 0,
    };
  }
}

export const FREE_FIRST_LIMITS: Record<'chat' | 'research' | 'image' | 'voice', RateLimitRule> = {
  chat: { windowMs: 60_000, maxRequests: 25 },
  research: { windowMs: 5 * 60_000, maxRequests: 5 },
  image: { windowMs: 10 * 60_000, maxRequests: 6 },
  voice: { windowMs: 10 * 60_000, maxRequests: 5 },
};
