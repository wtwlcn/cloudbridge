import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { EventsController } from './events.controller';
import { SseLimitGuard } from './sse-limit.guard';

@Module({
  imports: [StatsModule],
  controllers: [EventsController],
  providers: [SseLimitGuard],
})
export class EventsModule {}
