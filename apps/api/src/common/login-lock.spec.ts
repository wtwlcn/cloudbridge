import { describe, expect, it } from 'vitest';
import { ApiException } from './errors';
import { LoginLockout } from './login-lock';

describe('LoginLockout', () => {
  it('15 分钟内失败 5 次后锁定，返回 ACCOUNT_LOCKED 与 Retry-After', () => {
    const lock = new LoginLockout();
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i += 1) lock.recordFailure('u', t0 + i);
    expect(() => lock.assert('u', t0 + 10)).not.toThrow();
    lock.recordFailure('u', t0 + 10);
    try {
      lock.assert('u', t0 + 20);
      throw new Error('应当被锁定');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiException);
      expect((err as ApiException).code).toBe('ACCOUNT_LOCKED');
      expect((err as ApiException).retryAfterSeconds).toBeGreaterThan(0);
    }
  });

  it('超过 15 分钟的失败不再累计', () => {
    const lock = new LoginLockout();
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i += 1) lock.recordFailure('u', t0);
    lock.recordFailure('u', t0 + 16 * 60_000);
    expect(() => lock.assert('u', t0 + 16 * 60_000 + 1)).not.toThrow();
  });

  it('锁定到期后自动解除', () => {
    const lock = new LoginLockout();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i += 1) lock.recordFailure('u', t0);
    expect(() => lock.assert('u', t0 + 15 * 60_000 + 1)).not.toThrow();
  });

  it('reset 清空失败计数', () => {
    const lock = new LoginLockout();
    for (let i = 0; i < 4; i += 1) lock.recordFailure('u');
    lock.reset('u');
    lock.recordFailure('u');
    expect(() => lock.assert('u')).not.toThrow();
  });
});
