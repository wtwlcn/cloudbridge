import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  DUPLICATE_WINDOW_MS,
  MIN_SUBMIT_ELAPSED_MS,
  PUBLIC_QUESTION_STATUSES,
  TRUST_LEVEL_QUOTA,
} from '@yunqiao/shared';
import type {
  CreateQuestionInput,
  Locale,
  MyQuestionDto,
  MyQuestionQuery,
  PublicQuestionQuery,
  QuestionDetailDto,
  QuestionListItemDto,
} from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { toTraditional } from '../../common/opencc';
import { SettingsService } from '../../common/settings.service';
import { TurnstileService } from '../../common/turnstile.service';
import { PrismaService } from '../../prisma/prisma.service';
import { startOfTodayHkt } from '../../common/time';
import { StatsService } from '../stats/stats.service';
import { toAnswer, toListItem } from './question.mapper';

const PUBLIC_SELECT = {
  id: true,
  region: true,
  districtCode: true,
  topic: true,
  title: true,
  content: true,
  titleHk: true,
  contentHk: true,
  sourceLocale: true,
  nickname: true,
  status: true,
  answerCount: true,
  viewCount: true,
  createdAt: true,
  publishedAt: true,
} satisfies Prisma.QuestionSelect;

@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
    private readonly turnstile: TurnstileService,
    private readonly stats: StatsService,
  ) {}

  async listPublic(
    query: PublicQuestionQuery,
    locale: Locale,
  ): Promise<{ items: QuestionListItemDto[]; total: number }> {
    const where: Prisma.QuestionWhereInput = {
      deletedAt: null,
      status:
        query.status && query.status !== 'ALL'
          ? query.status
          : { in: PUBLIC_QUESTION_STATUSES },
    };
    if (query.region) where.region = query.region;
    if (query.district) where.districtCode = query.district;
    if (query.topic) where.topic = query.topic;
    if (query.q) {
      where.OR = [
        { title: { contains: query.q } },
        { content: { contains: query.q } },
        { titleHk: { contains: query.q } },
        { contentHk: { contains: query.q } },
      ];
    }

    const orderBy: Prisma.QuestionOrderByWithRelationInput[] =
      query.sort === 'hot'
        ? [{ viewCount: 'desc' }, { createdAt: 'desc' }]
        : [{ createdAt: 'desc' }];

    const [rows, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        select: PUBLIC_SELECT,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.question.count({ where }),
    ]);

    return { items: rows.map((row) => toListItem(row, locale)), total };
  }

  /** 公开详情；非公开状态只有提问者本人可见，其他人一律 404。 */
  async getPublicDetail(
    id: string,
    locale: Locale,
    viewerId?: string,
  ): Promise<QuestionDetailDto> {
    const row = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { ...PUBLIC_SELECT, userId: true, rejectReason: true },
    });
    if (!row) throw ApiException.notFound('问题不存在');

    const isPublic = (PUBLIC_QUESTION_STATUSES as string[]).includes(row.status);
    if (!isPublic && row.userId !== viewerId) throw ApiException.notFound('问题不存在');

    const [answers, related] = await Promise.all([
      this.prisma.answer.findMany({
        where: { questionId: id, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          authorName: true,
          content: true,
          contentHk: true,
          isOfficial: true,
          createdAt: true,
        },
      }),
      this.prisma.question.findMany({
        where: {
          deletedAt: null,
          status: { in: PUBLIC_QUESTION_STATUSES },
          id: { not: id },
          OR: [{ districtCode: row.districtCode }, { topic: row.topic }],
        },
        select: PUBLIC_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
    ]);

    if (isPublic) {
      await this.prisma.question
        .update({ where: { id }, data: { viewCount: { increment: 1 } } })
        .catch(() => undefined);
    }

    const listItem = toListItem(row, locale);
    const pickedContent =
      locale === 'zh-TW' && row.contentHk && row.contentHk.length > 0
        ? row.contentHk
        : row.content;

    return {
      ...listItem,
      rejectReason: row.rejectReason,
      content: pickedContent,
      originalTitle: row.title,
      originalContent: row.content,
      originalLocale: row.sourceLocale,
      answers: answers.map((a) => toAnswer(a, locale)),
      related: related.map((r) => toListItem(r, locale)),
    };
  }

  async listMine(
    userId: string,
    query: MyQuestionQuery,
    locale: Locale,
  ): Promise<{ items: MyQuestionDto[]; total: number }> {
    const where: Prisma.QuestionWhereInput = { userId, deletedAt: null };
    if (query.status !== 'ALL') where.status = query.status;

    const [rows, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          region: true,
          districtCode: true,
          topic: true,
          title: true,
          titleHk: true,
          sourceLocale: true,
          status: true,
          rejectReason: true,
          answerCount: true,
          createdAt: true,
          publishedAt: true,
        },
      }),
      this.prisma.question.count({ where }),
    ]);

    const items = rows.map((row) => ({
      id: row.id,
      region: row.region,
      districtCode: row.districtCode,
      topic: row.topic,
      title:
        locale === 'zh-TW' && row.titleHk && row.titleHk.length > 0 ? row.titleHk : row.title,
      status: row.status,
      rejectReason: row.rejectReason,
      answerCount: row.answerCount,
      createdAt: row.createdAt.toISOString(),
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    })) as MyQuestionDto[];

    return { items, total };
  }

  /** 当天（香港时间）已提交的问题数，用于配额计算。 */
  async countToday(userId: string): Promise<number> {
    return this.prisma.question.count({
      where: { userId, deletedAt: null, createdAt: { gte: startOfTodayHkt() } },
    });
  }

  async create(
    input: CreateQuestionInput,
    student: { id: string; status: string; trustLevel: keyof typeof TRUST_LEVEL_QUOTA; nickname: string },
    ip: string,
  ): Promise<{ id: string; status: 'PENDING' }> {
    const settings = await this.settings.getAll();
    if (settings.maintenanceMode || !settings.askEnabled) {
      throw ApiException.forbidden('当前暂停接收新问题');
    }
    if (student.status !== 'ACTIVE') {
      throw ApiException.forbidden('账号当前无法提问');
    }
    if (input.elapsedMs < MIN_SUBMIT_ELAPSED_MS) {
      throw ApiException.validation('提交过快，请确认内容后重试');
    }
    if (!(await this.turnstile.verify(input.turnstileToken, ip))) {
      throw new ApiException('CAPTCHA_FAILED', '人机验证未通过，请重试');
    }

    const quota = TRUST_LEVEL_QUOTA[student.trustLevel];
    const used = await this.countToday(student.id);
    if (used >= quota) {
      throw new ApiException(
        'QUOTA_EXCEEDED',
        '今天的提问次数已用完',
        { quota, used },
        60 * 60,
      );
    }

    const duplicateWindow = new Date(Date.now() - DUPLICATE_WINDOW_MS);
    const duplicate = await this.prisma.question.findFirst({
      where: {
        userId: student.id,
        title: input.title,
        content: input.content,
        createdAt: { gte: duplicateWindow },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ApiException('CONTENT_REJECTED', '刚刚已经提交过相同的问题');
    }

    const isTraditionalSource = input.sourceLocale === 'ZH_TW';
    const titleHk = isTraditionalSource ? input.title : toTraditional(input.title);
    const contentHk = isTraditionalSource ? input.content : toTraditional(input.content);

    const created = await this.prisma.question.create({
      data: {
        region: input.region,
        districtCode: input.districtCode,
        topic: input.topic,
        nickname: input.nickname ?? student.nickname,
        title: input.title,
        content: input.content,
        titleHk,
        contentHk,
        sourceLocale: input.sourceLocale,
        status: 'PENDING',
        userId: student.id,
        ipHash: hashIp(ip),
      },
      select: { id: true, status: true },
    });

    await this.audit.log({
      actorType: 'USER',
      actorUserId: student.id,
      action: 'question.submit',
      targetType: 'question',
      targetId: created.id,
      detail: { districtCode: input.districtCode, topic: input.topic },
      ipHash: hashIp(ip),
    });

    await this.stats.broadcastPending();

    return { id: created.id, status: 'PENDING' };
  }
}
