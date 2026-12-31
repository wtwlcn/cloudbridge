import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RATE_LIMIT_KEY, type RateLimitOptions, type RequestWithAuth } from './decorators';
import { ApiException } from './errors';
import { clientIp } from './ip';
import { RateLimitService } from './rate-limit.service';

/**
 * 按 @RateLimit() 声明限流。user 维度需要先跑认证守卫，
 * 因此在需要账号维度的控制器上写成 @UseGuards(XxxAuthGuard, RateLimitGuard)。
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RateLimitService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const declared = this.reflector.getAllAndOverride<RateLimitOptions[]>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!declared || declared.length === 0) return true;

    const req = context.switchToHttp().getRequest<RequestWithAuth>();
    for (const options of declared) {
      const keys: string[] = [];
      if (options.scope === 'ip' || options.scope === 'both') {
        keys.push(`${options.name}:ip:${clientIp(req)}`);
      }
      if (options.scope === 'user' || options.scope === 'both') {
        const actor = req.student?.id ?? req.admin?.id ?? `ip:${clientIp(req)}`;
        keys.push(`${options.name}:user:${actor}`);
      }

      for (const key of keys) {
        const result = this.limiter.check(key, options.limit, options.windowMs);
        if (!result.allowed) {
          throw ApiException.rateLimited('操作过于频繁，请稍后再试', result.retryAfterSeconds);
        }
      }
    }
    return true;
  }
}
