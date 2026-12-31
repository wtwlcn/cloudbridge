import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ARTICLE_CATEGORY_TOPIC, PUBLIC_QUESTION_STATUSES } from '@yunqiao/shared';
import type {
  AnnouncementDto,
  ArticleDetailDto,
  ArticleListItemDto,
  KnowledgeQuery,
  Locale,
} from '@yunqiao/shared';
import { ApiException } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { renderMarkdown, toListItem } from '../questions/question.mapper';
import {
  pickArticleContent,
  toAnnouncementDto,
  toArticleListItem,
} from './knowledge.mapper';

const ARTICLE_SELECT = {
  slug: true,
  category: true,
  titleZhCn: true,
  titleZhTw: true,
  excerptZhCn: true,
  excerptZhTw: true,
  contentZhCn: true,
  contentZhTw: true,
  coverUrl: true,
  publishedAt: true,
} satisfies Prisma.KnowledgeArticleSelect;

/** 相关问题复用公开问答的取稿逻辑，字段与 QuestionRow 对齐。 */
const RELATED_SELECT = {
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
export class KnowledgeService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(
    query: KnowledgeQuery,
    locale: Locale,
  ): Promise<{ items: ArticleListItemDto[]; total: number }> {
    const where: Prisma.KnowledgeArticleWhereInput = { status: 'PUBLISHED' };
    if (query.category) where.category = query.category;

    const [rows, total] = await Promise.all([
      this.prisma.knowledgeArticle.findMany({
        where,
        select: ARTICLE_SELECT,
        orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.knowledgeArticle.count({ where }),
    ]);

    return { items: rows.map((row) => toArticleListItem(row, locale)), total };
  }

  /** 公开详情：只暴露 PUBLISHED，草稿一律 404。 */
  async getPublicDetail(slug: string, locale: Locale): Promise<ArticleDetailDto> {
    const row = await this.prisma.knowledgeArticle.findFirst({
      where: { slug, status: 'PUBLISHED' },
      select: ARTICLE_SELECT,
    });
    if (!row) throw ApiException.notFound('文章不存在');

    const topic = ARTICLE_CATEGORY_TOPIC[row.category as keyof typeof ARTICLE_CATEGORY_TOPIC];
    const related = topic
      ? await this.prisma.question.findMany({
          where: {
            deletedAt: null,
            status: { in: PUBLIC_QUESTION_STATUSES },
            topic,
          },
          select: RELATED_SELECT,
          orderBy: { createdAt: 'desc' },
          take: 3,
        })
      : [];

    return {
      ...toArticleListItem(row, locale),
      contentHtml: renderMarkdown(pickArticleContent(row, locale)),
      relatedQuestions: related.map((r) => toListItem(r, locale)),
    };
  }

  async listActiveAnnouncements(locale: Locale): Promise<AnnouncementDto[]> {
    const now = new Date();
    const rows = await this.prisma.announcement.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    return rows.map((row) => toAnnouncementDto(row, locale));
  }
}