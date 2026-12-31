import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AdminArticleDto,
  AdminKnowledgeQuery,
  ArticlePatchInput,
  ArticleUpsertInput,
} from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { PrismaService } from '../../prisma/prisma.service';

type AdminLike = { id: string };

function toAdminArticle(row: {
  id: string;
  slug: string;
  category: string;
  titleZhCn: string;
  titleZhTw: string;
  excerptZhCn: string | null;
  excerptZhTw: string | null;
  contentZhCn: string;
  contentZhTw: string;
  coverUrl: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  sortOrder: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): AdminArticleDto {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category as AdminArticleDto['category'],
    titleZhCn: row.titleZhCn,
    titleZhTw: row.titleZhTw,
    excerptZhCn: row.excerptZhCn ?? '',
    excerptZhTw: row.excerptZhTw ?? '',
    contentZhCn: row.contentZhCn,
    contentZhTw: row.contentZhTw,
    coverUrl: row.coverUrl ?? '',
    status: row.status,
    sortOrder: row.sortOrder,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class AdminKnowledgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    query: AdminKnowledgeQuery,
  ): Promise<{ items: AdminArticleDto[]; total: number }> {
    const where: Prisma.KnowledgeArticleWhereInput = {};
    if (query.status !== 'ALL') where.status = query.status;
    if (query.category) where.category = query.category;
    if (query.q) {
      where.OR = [
        { slug: { contains: query.q } },
        { titleZhCn: { contains: query.q } },
        { titleZhTw: { contains: query.q } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.knowledgeArticle.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.knowledgeArticle.count({ where }),
    ]);
    return { items: rows.map(toAdminArticle), total };
  }

  async get(id: string): Promise<AdminArticleDto> {
    const row = await this.prisma.knowledgeArticle.findUnique({ where: { id } });
    if (!row) throw ApiException.notFound('文章不存在');
    return toAdminArticle(row);
  }

  async create(input: ArticleUpsertInput, admin: AdminLike, ip: string): Promise<AdminArticleDto> {
    await this.assertSlugFree(input.slug);
    const row = await this.prisma.knowledgeArticle.create({
      data: {
        slug: input.slug,
        category: input.category,
        titleZhCn: input.titleZhCn,
        titleZhTw: input.titleZhTw,
        excerptZhCn: input.excerptZhCn || null,
        excerptZhTw: input.excerptZhTw || null,
        contentZhCn: input.contentZhCn,
        contentZhTw: input.contentZhTw,
        coverUrl: input.coverUrl || null,
        status: input.status,
        sortOrder: input.sortOrder,
        publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'article.create',
      targetType: 'article',
      targetId: row.id,
      detail: { slug: row.slug, status: row.status },
      ipHash: hashIp(ip),
    });
    return toAdminArticle(row);
  }

  async patch(
    id: string,
    input: ArticlePatchInput,
    admin: AdminLike,
    ip: string,
  ): Promise<AdminArticleDto> {
    const existing = await this.prisma.knowledgeArticle.findUnique({ where: { id } });
    if (!existing) throw ApiException.notFound('文章不存在');
    if (input.slug && input.slug !== existing.slug) await this.assertSlugFree(input.slug, id);

    const data: Prisma.KnowledgeArticleUpdateInput = {};
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.category !== undefined) data.category = input.category;
    if (input.titleZhCn !== undefined) data.titleZhCn = input.titleZhCn;
    if (input.titleZhTw !== undefined) data.titleZhTw = input.titleZhTw;
    if (input.excerptZhCn !== undefined) data.excerptZhCn = input.excerptZhCn || null;
    if (input.excerptZhTw !== undefined) data.excerptZhTw = input.excerptZhTw || null;
    if (input.contentZhCn !== undefined) data.contentZhCn = input.contentZhCn;
    if (input.contentZhTw !== undefined) data.contentZhTw = input.contentZhTw;
    if (input.coverUrl !== undefined) data.coverUrl = input.coverUrl || null;
    if (input.status !== undefined) data.status = input.status;
    if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
    // 首次转正式发布时补发布时间；之后不覆盖，保持列表排序稳定。
    if (input.status === 'PUBLISHED' && !existing.publishedAt) data.publishedAt = new Date();

    const row = await this.prisma.knowledgeArticle.update({ where: { id }, data });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'article.edit',
      targetType: 'article',
      targetId: id,
      detail: { slug: row.slug, fields: Object.keys(input) },
      ipHash: hashIp(ip),
    });
    return toAdminArticle(row);
  }

  /** 模型无 deletedAt，文章删除为物理删除。 */
  async delete(id: string, admin: AdminLike, ip: string): Promise<void> {
    const existing = await this.prisma.knowledgeArticle.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) throw ApiException.notFound('文章不存在');
    await this.prisma.knowledgeArticle.delete({ where: { id } });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'article.delete',
      targetType: 'article',
      targetId: id,
      detail: { slug: existing.slug },
      ipHash: hashIp(ip),
    });
  }

  private async assertSlugFree(slug: string, excludeId?: string): Promise<void> {
    const clash = await this.prisma.knowledgeArticle.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (clash && clash.id !== excludeId) {
      throw ApiException.validation('slug 已被其他文章使用', { slug });
    }
  }
}