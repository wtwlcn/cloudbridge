import { Global, Module } from '@nestjs/common';
import { EventsService } from './events.service';

/**
 * 进程内事件总线单独成全局模块：StatsService 要用它广播，EventsController 又要用 StatsService，
 * 放一起会形成模块循环依赖。
 */
@Global()
@Module({
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsCoreModule {}
