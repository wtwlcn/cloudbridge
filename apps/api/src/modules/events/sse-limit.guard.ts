import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiException } from '../../common/errors';
import { clientIp } from '../../common/ip';
import { EventsService } from './events.service';

/** SSE 并发连接限制：每个 IP 最多 5 条（规划 §7.5）。 */
@Injectable()
export class SseLimitGuard implements CanActivate {
  constructor(private readonly events: EventsService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const ip = clientIp(req);

    if (!this.events.acquire(ip)) {
      throw ApiException.rateLimited('实时连接过多，请稍后再试', 30);
    }
    res.on('close', () => this.events.release(ip));
    return true;
  }
}
