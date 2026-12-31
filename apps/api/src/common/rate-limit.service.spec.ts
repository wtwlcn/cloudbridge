import { describe, expect, it } from 'vitest';
import { RateLimitService } from './rate-limit.service';

describe('RateLimitService', () => {
  it('窗口内到达上限后拒绝并给出 Retry-After', () => {
    const limiter = new RateLimitService();
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.check('k', 5, 60_000, now + i).allowed).toBe(true);
    }
    const blocked = limiter.check('k', 5, 60_000, now + 10);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('窗口滑过后恢复', () => {
    const limiter = new RateLimitService();
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) limiter.check('k', 5, 60_000, now);
    expect(limiter.check('k', 5, 60_000, now + 60_001).allowed).toBe(true);
  });

  it('不同 key 互不影响', () => {
    const limiter = new RateLimitService();
    expect(limiter.check('a', 1, 60_000, 0).allowed).toBe(true);
    expect(limiter.check('b', 1, 60_000, 0).allowed).toBe(true);
    expect(limiter.check('a', 1, 60_000, 1).allowed).toBe(false);
  });
});
