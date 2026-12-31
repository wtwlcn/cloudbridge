import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import type { BootstrapDto, TopicDto } from '@yunqiao/shared';
import { TOPICS } from '@yunqiao/shared';
import { RateLimit } from '../../common/decorators';
import { resolveLocale } from '../../common/locale';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { SettingsService } from '../../common/settings.service';
import { DistrictsService } from '../districts/districts.service';
import { StatsService } from '../stats/stats.service';

@Controller('bootstrap')
export class BootstrapController {
  constructor(
    private readonly settings: SettingsService,
    private readonly districts: DistrictsService,
    private readonly stats: StatsService,
  ) {}

  /** 首屏需要的静态与准静态数据，一次请求拿齐。 */
  @Get()
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async get(@Req() req: Request): Promise<BootstrapDto> {
    const [settings, districts, stats] = await Promise.all([
      this.settings.getAll(),
      this.districts.list(),
      this.stats.getOverview(),
    ]);

    const topics: TopicDto[] = TOPICS.map((t) => ({
      code: t.code,
      nameZhCn: t.nameZhCn,
      nameZhTw: t.nameZhTw,
    }));

    return { settings, districts, topics, stats, locale: resolveLocale(req) };
  }
}
