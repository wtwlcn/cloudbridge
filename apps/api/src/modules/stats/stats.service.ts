import { Injectable } from '@nestjs/common';
import { PUBLIC_QUESTION_STATUSES, DISTRICTS, REGION_CODES } from '@yunqiao/shared';
import type { RegionCode, StatsOverviewDto, TopicCode, TrendPointDto } from '@yunqiao/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { startOfTodayHkt, toHktDate } from '../../common/time';
import { EventsService } from '../events/events.service';

const CACHE_TTL_MS = 5_000;
const MAP_DISTRICT_TOTAL = DISTRICTS.filter((d) => d.onMap).length;

@Injectable()
export class StatsService {
  private cache: { value: StatsOverviewDto; expiresAt: number } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /** 统计口径见规划 §6.5：只算 PUBLISHED / ANSWERED 且未软删除的问题。 */
  async getOverview(): Promise<StatsOverviewDto> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;

    const where = { status: { in: PUBLIC_QUESTION_STATUSES }, deletedAt: null };

    const [total, answered, today, byDistrict, byRegion] = await Promise.all([
      this.prisma.question.count({ where }),
      this.prisma.question.count({ where: { ...where, answerCount: { gt: 0 } } }),
      this.prisma.question.count({
        where: { ...where, publishedAt: { gte: startOfTodayHkt() } },
      }),
      this.prisma.question.groupBy({ by: ['districtCode'], where, _count: { _all: true } }),
      this.prisma.question.groupBy({ by: ['region'], where, _count: { _all: true } }),
    ]);

    const districts: Record<string, number> = Object.fromEntries(
      DISTRICTS.map((d) => [d.code, 0]),
    );
    for (const row of byDistrict) {
      districts[row.districtCode] = row._count._all;
    }

    const regions = Object.fromEntries(REGION_CODES.map((code) => [code, 0])) as Record<RegionCode, number>;
    for (const row of byRegion) {
      regions[row.region as RegionCode] = row._count._all;
    }

    const coveredDistricts = DISTRICTS.filter((d) => d.onMap && (districts[d.code] ?? 0) > 0).length;

    const value: StatsOverviewDto = {
      total,
      answered,
      today,
      byRegion: regions,
      districts,
      coveredDistricts,
      mapDistrictTotal: MAP_DISTRICT_TOTAL,
      updatedAt: new Date().toISOString(),
    };

    this.cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  }

  async getTrend(days: number): Promise<TrendPointDto[]> {
    const start = new Date(startOfTodayHkt().getTime() - (days - 1) * 86_400_000);
    const [questions, answers] = await Promise.all([
      this.prisma.question.findMany({
        where: {
          status: { in: PUBLIC_QUESTION_STATUSES },
          deletedAt: null,
          publishedAt: { gte: start },
        },
        select: { publishedAt: true },
      }),
      this.prisma.answer.findMany({
        where: { deletedAt: null, createdAt: { gte: start } },
        select: { createdAt: true },
      }),
    ]);

    const buckets = new Map<string, TrendPointDto>();
    for (let i = 0; i < days; i += 1) {
      const date = new Date(start.getTime() + i * 86_400_000);
      buckets.set(toHktDate(date), { date: toHktDate(date), questions: 0, answers: 0 });
    }
    for (const q of questions) {
      if (!q.publishedAt) continue;
      const bucket = buckets.get(toHktDate(q.publishedAt));
      if (bucket) bucket.questions += 1;
    }
    for (const a of answers) {
      const bucket = buckets.get(toHktDate(a.createdAt));
      if (bucket) bucket.answers += 1;
    }
    return [...buckets.values()];
  }

  async getByTopic(): Promise<Record<TopicCode, number>> {    const rows = await this.prisma.question.groupBy({
      by: ['topic'],
      where: { status: { in: PUBLIC_QUESTION_STATUSES }, deletedAt: null },
      _count: { _all: true },
    });
    const result = { AIRCRAFT: 0, PRINCIPLES: 0, SPACE: 0, CAREER: 0, OTHER: 0 } as Record<
      TopicCode,
      number
    >;
    for (const row of rows) result[row.topic as TopicCode] = row._count._all;
    return result;
  }

  async countPending(): Promise<number> {
    return this.prisma.question.count({ where: { status: 'PENDING', deletedAt: null } });
  }

  /** 新问题提交后提醒后台：只推数量，不推正文。 */
  async broadcastPending(): Promise<void> {
    this.events.publishAdminPending({ pending: await this.countPending() });
  }

  /** 任何公开计数变化后调用：失效缓存并把完整快照推给所有客户端。 */
  async invalidateAndBroadcast(): Promise<void> {
    this.cache = null;
    const snapshot = await this.getOverview();
    this.events.publishStats(snapshot);
  }

  invalidate(): void {
    this.cache = null;
  }
}

