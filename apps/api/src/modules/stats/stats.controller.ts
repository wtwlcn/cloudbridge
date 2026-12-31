import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { trendQuerySchema } from '@yunqiao/shared';
import { RateLimit } from '../../common/decorators';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { ZodPipe } from '../../common/zod.pipe';
import { StatsService } from './stats.service';

@Controller('stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('overview')
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async overview() {
    return this.stats.getOverview();
  }

  @Get('trend')
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async trend(
    @Query(new ZodPipe(trendQuerySchema)) query: typeof trendQuerySchema._type,
    @Req() _req: Request,
  ) {
    return this.stats.getTrend(query.days);
  }
}
