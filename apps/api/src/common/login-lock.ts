import { ApiException } from './errors';

interface LockState {
  failures: number[];
  lockedUntil: number | null;
}

/**
 * 登录失败锁定：15 分钟内失败 5 次锁 15 分钟（规划 §7.3）。
 * 单实例进程内实现；多实例部署时改成共享存储即可，调用方式不变。
 */
export class LoginLockout {
  private readonly states = new Map<string, LockState>();

  constructor(
    private readonly threshold = 5,
    private readonly windowMs = 15 * 60_000,
    private readonly lockMs = 15 * 60_000,
  ) {}

  assert(key: string, now = Date.now()): void {
    const state = this.states.get(key);
    if (!state?.lockedUntil) return;
    if (state.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((state.lockedUntil - now) / 1000);
      throw new ApiException(
        'ACCOUNT_LOCKED',
        '登录失败次数过多，请稍后再试',
        undefined,
        retryAfterSeconds,
      );
    }
    this.states.delete(key);
  }

  recordFailure(key: string, now = Date.now()): void {
    const state = this.states.get(key) ?? { failures: [], lockedUntil: null };
    state.failures = state.failures.filter((t) => t > now - this.windowMs);
    state.failures.push(now);
    if (state.failures.length >= this.threshold) {
      state.lockedUntil = now + this.lockMs;
      state.failures = [];
    }
    this.states.set(key, state);
  }

  reset(key: string): void {
    this.states.delete(key);
  }

  clear(): void {
    this.states.clear();
  }
}
