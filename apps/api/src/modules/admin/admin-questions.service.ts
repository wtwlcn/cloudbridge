import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AdminQuestionDetailDto,
  AdminQuestionListItemDto,
  AdminQuestionPatchInput,
  AdminQuestionQuery,
  AnswerUpsertInput,
  AuditLogDto,
  Locale,
  RejectQuestionInput,
} from '@yunqiao/shared';
import { REJECT_REASON_LABELS } from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { toTraditional } from '../../common/opencc';
import { detectPiiHints } from '../../common/pii';
import { SensitiveWordsService } from '../../common/sensitive-words.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { toAnswer, toListItem } from '../questions/question.mapper';

const LIST_SELECT = {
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
  updatedAt: true,
  publishedAt: true,
  isSeed: true,
  rejectReason: true,
  ipHash: true,
  userId: true,
  user: { select: { username: true, trustLevel: true, status: true } },
} satisfies Prisma.QuestionSelect;

@Injectable()
export class AdminQuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly stats: StatsService,
    private readonly sensitive: SensitiveWordsService,
  ) {}

  async list(
    query: AdminQuestionQuery,
    locale: Locale,
  ): Promise<{ items: AdminQuestionListItemDto[]; total: number }> {
    const where: Prisma.QuestionWhereInput = { deletedAt: null };
    if (query.status !== 'ALL') where.status = query.status;
    if (query.region) where.region = query.region;
    if (query.district) where.districtCode = query.district;
    if (query.topic) where.topic = query.topic;
    if (query.q) {
      where.OR = [{ title: { contains: query.q } }, { content: { contains: query.q } }];
    }

    const [rows, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        select: LIST_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.question.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...toListItem(row, locale),
        username: row.user?.username ?? null,
        trustLevel: row.user?.trustLevel ?? null,
        isSeed: row.isSeed,
        updatedAt: row.updatedAt.toISOString(),
      })),
      total,
    };
  }

  async detail(id: string, locale: Locale): Promise<AdminQuestionDetailDto> {
    const row = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...LIST_SELECT,
        answers: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            authorId: true,
            authorName: true,
            content: true,
            contentHk: true,
            isOfficial: true,
            createdAt: true,
            deletedAt: true,
          },
        },
      },
    });
    if (!row) throw ApiException.notFound('问题不存在');

    const [sensitiveHits, auditRows] = await Promise.all([
      this.sensitive.findHits(`${row.title}\n${row.content}`),
      this.prisma.auditLog.findMany({
        where: { targetType: 'question', targetId: id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { actorAdmin: { select: { displayName: true } }, actorUser: { select: { username: true } } },
      }),
    ]);

    const base = toListItem(row, locale);
    return {
      ...base,
      username: row.user?.username ?? null,
      trustLevel: row.user?.trustLevel ?? null,
      isSeed: row.isSeed,
      updatedAt: row.updatedAt.toISOString(),
      content: row.content,
      originalTitle: row.title,
      originalContent: row.content,
      titleHk: row.titleHk,
      contentHk: row.contentHk,
      sourceLocale: row.sourceLocale,
      ipHash: row.ipHash,
      rejectReason: row.rejectReason,
      userId: row.userId,
      userStatus: row.user?.status ?? null,
      answers: row.answers.map((a) => ({
        ...toAnswer(a, locale),
        contentHk: a.contentHk,
        authorId: a.authorId,
        deletedAt: a.deletedAt ? a.deletedAt.toISOString() : null,
      })),
      sensitiveHits,
      piiHints: detectPiiHints(`${row.title}\n${row.content}`),
      audit: auditRows.map((log) => this.toAuditDto(log)),
    };
  }

  /** 审核通过：生成繁体稿 → PUBLISHED → 广播统计。 */
  async approve(id: string, admin: AuthenticatedAdminLike, ip: string): Promise<void> {
    const question = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true, title: true, content: true, titleHk: true, contentHk: true, districtCode: true, topic: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');
    if (question.status !== 'PENDING') {
      throw ApiException.validation('只有待审核的问题可以通过审核');
    }

    await this.prisma.question.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        rejectReason: null,
        titleHk: question.titleHk ?? toTraditional(question.title),
        contentHk: question.contentHk ?? toTraditional(question.content),
      },
    });

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'question.approve',
      targetType: 'question',
      targetId: id,
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
    await this.stats.broadcastPending();
  }

  async reject(
    id: string,
    input: RejectQuestionInput,
    admin: AuthenticatedAdminLike,
    ip: string,
  ): Promise<void> {
    const question = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');
    if (question.status !== 'PENDING' && question.status !== 'PUBLISHED') {
      throw ApiException.validation('当前状态不能驳回');
    }

    const presetLabel = REJECT_REASON_LABELS[input.preset].zhCn;
    const reason = input.note ? `${presetLabel}：${input.note}` : presetLabel;

    await this.prisma.question.update({
      where: { id },
      data: { status: 'REJECTED', rejectReason: reason.slice(0, 200) },
    });

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'question.reject',
      targetType: 'question',
      targetId: id,
      detail: { preset: input.preset },
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
    await this.stats.broadcastPending();
  }

  async patch(
    id: string,
    input: AdminQuestionPatchInput,
    admin: AuthenticatedAdminLike,
    ip: string,
  ): Promise<void> {
    const question = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, title: true, content: true, titleHk: true, contentHk: true, districtCode: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');

    const data: Prisma.QuestionUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.content !== undefined) data.content = input.content;
    if (input.topic !== undefined) data.topic = input.topic;
    if (input.nickname !== undefined) data.nickname = input.nickname;
    if (input.districtCode !== undefined) {
      data.district = { connect: { code: input.districtCode } };
      const district = await this.prisma.district.findUnique({
        where: { code: input.districtCode },
        select: { region: true },
      });
      if (district) data.region = district.region;
    }
    if (input.titleHk !== undefined) data.titleHk = input.titleHk;
    else if (input.title !== undefined) data.titleHk = toTraditional(input.title);
    if (input.contentHk !== undefined) data.contentHk = input.contentHk;
    else if (input.content !== undefined) data.contentHk = toTraditional(input.content);

    await this.prisma.question.update({ where: { id }, data });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'question.edit',
      targetType: 'question',
      targetId: id,
      detail: { fields: Object.keys(input) },
      ipHash: hashIp(ip),
    });
    if (input.districtCode !== undefined && input.districtCode !== question.districtCode) {
      await this.stats.invalidateAndBroadcast();
    }
  }

  async close(id: string, reason: string, admin: AuthenticatedAdminLike, ip: string): Promise<void> {
    const question = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');
    if (question.status !== 'PUBLISHED' && question.status !== 'ANSWERED') {
      throw ApiException.validation('只有公开中的问题可以关闭');
    }

    await this.prisma.question.update({ where: { id }, data: { status: 'CLOSED' } });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'question.close',
      targetType: 'question',
      targetId: id,
      detail: { reason },
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
  }

  async reopen(id: string, admin: AuthenticatedAdminLike, ip: string): Promise<void> {
    const question = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true, answerCount: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');
    if (question.status !== 'CLOSED') throw ApiException.validation('只有已关闭的问题可以重开');

    await this.prisma.question.update({
      where: { id },
      data: { status: question.answerCount > 0 ? 'ANSWERED' : 'PUBLISHED' },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'question.reopen',
      targetType: 'question',
      targetId: id,
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
  }

  async softDelete(id: string, admin: AuthenticatedAdminLike, ip: string): Promise<void> {
    const question = await this.prisma.question.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');

    await this.prisma.question.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'question.delete',
      targetType: 'question',
      targetId: id,
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
    await this.stats.broadcastPending();
  }

  /* ------------------------------ 回答 ------------------------------ */

  async createAnswer(
    questionId: string,
    input: AnswerUpsertInput,
    admin: AuthenticatedAdminLike,
    ip: string,
  ): Promise<{ id: string }> {
    const question = await this.prisma.question.findFirst({
      where: { id: questionId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!question) throw ApiException.notFound('问题不存在');
    if (question.status !== 'PUBLISHED' && question.status !== 'ANSWERED') {
      throw ApiException.validation('问题通过审核后才能回答');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const answer = await tx.answer.create({
        data: {
          questionId,
          authorId: admin.id,
          // 显示名用快照，避免管理员改名后历史回答跟着变（规划 §8.4）。
          authorName: admin.displayName,
          content: input.content,
          contentHk: input.contentHk ?? toTraditional(input.content),
          isOfficial: true,
        },
        select: { id: true },
      });
      const count = await tx.answer.count({ where: { questionId, deletedAt: null } });
      await tx.question.update({
        where: { id: questionId },
        data: { answerCount: count, status: 'ANSWERED' },
      });
      return answer;
    });

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'answer.create',
      targetType: 'answer',
      targetId: created.id,
      detail: { questionId },
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
    return created;
  }

  async patchAnswer(
    answerId: string,
    input: AnswerUpsertInput,
    admin: AuthenticatedAdminLike,
    ip: string,
  ): Promise<void> {
    const answer = await this.prisma.answer.findFirst({
      where: { id: answerId, deletedAt: null },
      select: { id: true, questionId: true },
    });
    if (!answer) throw ApiException.notFound('回答不存在');

    await this.prisma.answer.update({
      where: { id: answerId },
      data: {
        content: input.content,
        contentHk: input.contentHk ?? toTraditional(input.content),
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'answer.edit',
      targetType: 'answer',
      targetId: answerId,
      detail: { questionId: answer.questionId },
      ipHash: hashIp(ip),
    });
  }

  /** 软删除回答；没有有效回答时问题回到 PUBLISHED。 */
  async deleteAnswer(answerId: string, admin: AuthenticatedAdminLike, ip: string): Promise<void> {
    const answer = await this.prisma.answer.findFirst({
      where: { id: answerId, deletedAt: null },
      select: { id: true, questionId: true },
    });
    if (!answer) throw ApiException.notFound('回答不存在');

    await this.prisma.$transaction(async (tx) => {
      await tx.answer.update({ where: { id: answerId }, data: { deletedAt: new Date() } });
      const count = await tx.answer.count({
        where: { questionId: answer.questionId, deletedAt: null },
      });
      const question = await tx.question.findUniqueOrThrow({
        where: { id: answer.questionId },
        select: { status: true },
      });
      await tx.question.update({
        where: { id: answer.questionId },
        data: {
          answerCount: count,
          status: count === 0 && question.status === 'ANSWERED' ? 'PUBLISHED' : question.status,
        },
      });
    });

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'answer.delete',
      targetType: 'answer',
      targetId: answerId,
      detail: { questionId: answer.questionId },
      ipHash: hashIp(ip),
    });
    await this.stats.invalidateAndBroadcast();
  }

  private toAuditDto(log: {
    id: string;
    actorType: string;
    action: string;
    targetType: string;
    targetId: string | null;
    detail: Prisma.JsonValue;
    createdAt: Date;
    actorAdmin: { displayName: string } | null;
    actorUser: { username: string } | null;
  }): AuditLogDto {
    return {
      id: log.id,
      actorType: log.actorType as AuditLogDto['actorType'],
      actorName: log.actorAdmin?.displayName ?? log.actorUser?.username ?? null,
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      detail: log.detail,
      createdAt: log.createdAt.toISOString(),
    };
  }
}

export interface AuthenticatedAdminLike {
  id: string;
  displayName: string;
}
