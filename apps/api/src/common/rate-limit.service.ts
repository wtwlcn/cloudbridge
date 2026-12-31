import { Injectable } from '@nestjs/common';

interface Bucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * 进程内滑动窗口限流（单机部署，不引入 Redis）。
 * 窗口内累计次数达到上限即拒绝，并给出 Retry-After。
 */
@Injectable()
export class RateLimitService {
  private readonly buckets = new Map<string, Bucket>();

  check(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    const floor = now - windowMs;
    bucket.timestamps = bucket.timestamps.filter((t) => t > floor);

    if (bucket.timestamps.length >= limit) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.buckets.set(key, bucket);
      return { allowed: false, retryAfterSeconds };
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /** 命中即计数，失败后不消耗配额（登录失败锁定另有专门逻辑）。 */
  peek(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
    const bucket = this.buckets.get(key);
    if (!bucket) return { allowed: true, retryAfterSeconds: 0 };
    const floor = now - windowMs;
    const live = bucket.timestamps.filter((t) => t > floor);
    if (live.length >= limit) {
      const oldest = live[0] ?? now;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /** 定时清理过期桶，避免长期运行内存增长。 */
  sweep(windowMs = 60 * 60 * 1000, now = Date.now()): void {
    for (const [key, bucket] of this.buckets) {
      const live = bucket.timestamps.filter((t) => t > now - windowMs);
      if (live.length === 0) this.buckets.delete(key);
      else bucket.timestamps = live;
    }
  }

  reset(): void {
    this.buckets.clear();
  }
}
