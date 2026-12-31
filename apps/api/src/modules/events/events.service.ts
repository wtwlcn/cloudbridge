import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { MessageEvent } from '@nestjs/common';
import type { RegionCode } from '@yunqiao/shared';
import { Observable } from 'rxjs';

const PING_INTERVAL_MS = 25_000;
const MAX_SSE_PER_IP = 5;

export interface QuestionPublishedEvent {
  id: string;
  region: RegionCode;
  districtCode: string;
  topic: string;
}

/**
 * 进程内事件总线（单实例部署足够；多实例时改成 Redis Pub/Sub，接口不变）。
 * 公共通道只推聚合统计，不含问题正文。
 */
@Injectable()
export class EventsService {
  private readonly emitter = new EventEmitter();
  private readonly connections = new Map<string, number>();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  publishStats(payload: unknown): void {
    this.emitter.emit('stats', payload);
  }

  publishQuestion(payload: QuestionPublishedEvent): void {
    this.emitter.emit('question.published', payload);
  }

  publishAdminPending(payload: { pending: number }): void {
    this.emitter.emit('admin.pending', payload);
  }

  acquire(ip: string): boolean {
    const current = this.connections.get(ip) ?? 0;
    if (current >= MAX_SSE_PER_IP) return false;
    this.connections.set(ip, current + 1);
    return true;
  }

  release(ip: string): void {
    const current = this.connections.get(ip) ?? 0;
    if (current <= 1) this.connections.delete(ip);
    else this.connections.set(ip, current - 1);
  }

  /** 公共通道：统计快照 + 新问题已发布 + 心跳。 */
  statsStream(): Observable<MessageEvent> {
    return this.stream(['stats', 'question.published']);
  }

  /** 后台通道：待审核数量 + 心跳。 */
  adminStream(): Observable<MessageEvent> {
    return this.stream(['admin.pending']);
  }

  private stream(types: string[]): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      const handlers = types.map((type) => {
        const handler = (data: unknown) =>
          subscriber.next({ type, data: data as Record<string, unknown> });
        this.emitter.on(type, handler);
        return { type, handler };
      });
      const ping = setInterval(() => {
        subscriber.next({ type: 'ping', data: { ts: Date.now() } });
      }, PING_INTERVAL_MS);

      return () => {
        clearInterval(ping);
        for (const { type, handler } of handlers) this.emitter.off(type, handler);
      };
    });
  }
}
