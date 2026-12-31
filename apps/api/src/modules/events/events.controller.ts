import { Controller, Sse, UseGuards } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { defer, from, map, merge } from 'rxjs';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import { StatsService } from '../stats/stats.service';
import { EventsService } from './events.service';
import { SseLimitGuard } from './sse-limit.guard';

@Controller()
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly stats: StatsService,
  ) {}

  /** 公共通道：只推聚合统计与「新问题已发布」，不含正文。 */
  @Sse('events')
  @UseGuards(SseLimitGuard)
  stream() {
    const initial = defer(() =>
      from(this.stats.getOverview()).pipe(
        map((stats): MessageEvent => ({ type: 'stats', data: stats })),
      ),
    );
    return merge(initial, this.events.statsStream());
  }

  /** 后台通道：待审核数量变化。 */
  @Sse('admin/events')
  @UseGuards(AdminAuthGuard, SseLimitGuard)
  adminStream() {
    const initial = defer(() =>
      from(this.stats.countPending()).pipe(
        map((pending): MessageEvent => ({ type: 'admin.pending', data: { pending } })),
      ),
    );
    return merge(initial, this.events.adminStream());
  }
}
