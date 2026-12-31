import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AdminUserDetailDto,
  AdminUserListItemDto,
  AdminUserPatchInput,
  AdminUserQuery,
  AuditLogDto,
} from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { generateToken } from '../../common/crypto';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { PrismaService } from '../../prisma/prisma.service';

const RESET_TOKEN_TTL_MS = 24 * 60 * 60_000;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: AdminUserQuery): Promise<{ items: AdminUserListItemDto[]; total: number }> {
    const where: Prisma.StudentUserWhereInput = { deletedAt: null };
    if (query.status !== 'ALL') where.status = query.status;
    if (query.trustLevel !== 'ALL') where.trustLevel = query.trustLevel;
    if (query.region) where.region = query.region;
    if (query.q) {
      where.OR = [{ username: { contains: query.q } }, { nickname: { contains: query.q } }];
    }

    const [rows, total] = await Promise.all([
      this.prisma.studentUser.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          username: true,
          nickname: true,
          region: true,
          districtCode: true,
          trustLevel: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
          _count: { select: { questions: true } },
        },
      }),
      this.prisma.studentUser.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        username: row.username,
        nickname: row.nickname,
        region: row.region,
        districtCode: row.districtCode,
        trustLevel: row.trustLevel,
        status: row.status,
        questionCount: row._count.questions,
        createdAt: row.createdAt.toISOString(),
        lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
      })),
      total,
    };
  }

  async detail(id: string): Promise<AdminUserDetailDto> {
    const user = await this.prisma.studentUser.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        username: true,
        nickname: true,
        region: true,
        districtCode: true,
        trustLevel: true,
        status: true,
        createdAt: true,
        lastLoginAt: true,
        email: true,
        emailVerifiedAt: true,
        inviteCode: { select: { code: true } },
        questions: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            region: true,
            districtCode: true,
            topic: true,
            title: true,
            status: true,
            rejectReason: true,
            answerCount: true,
            createdAt: true,
            publishedAt: true,
          },
        },
        _count: { select: { questions: true } },
      },
    });
    if (!user) throw ApiException.notFound('账号不存在');

    const logs = await this.prisma.auditLog.findMany({
      where: { actorUserId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        actorAdmin: { select: { displayName: true } },
        actorUser: { select: { username: true } },
      },
    });

    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      region: user.region,
      districtCode: user.districtCode,
      trustLevel: user.trustLevel,
      status: user.status,
      questionCount: user._count.questions,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      inviteCode: user.inviteCode?.code ?? null,
      questions: user.questions.map((q) => ({
        id: q.id,
        region: q.region,
        districtCode: q.districtCode,
        topic: q.topic,
        title: q.title,
        status: q.status,
        rejectReason: q.rejectReason,
        answerCount: q.answerCount,
        createdAt: q.createdAt.toISOString(),
        publishedAt: q.publishedAt ? q.publishedAt.toISOString() : null,
      })),
      audit: logs.map((log) => ({
        id: log.id,
        actorType: log.actorType,
        actorName: log.actorAdmin?.displayName ?? log.actorUser?.username ?? null,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        detail: log.detail,
        createdAt: log.createdAt.toISOString(),
      })) as AuditLogDto[],
    };
  }

  /** 禁言 / 封禁 / 解封 / 调整信任等级：必须填原因并留痕（规划 §6.3A）。 */
  async patch(
    id: string,
    input: AdminUserPatchInput,
    admin: { id: string },
    ip: string,
  ): Promise<void> {
    const user = await this.prisma.studentUser.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true, trustLevel: true },
    });
    if (!user) throw ApiException.notFound('账号不存在');

    await this.prisma.studentUser.update({
      where: { id },
      data: {
        ...(input.status ? { status: input.status } : {}),
        ...(input.trustLevel ? { trustLevel: input.trustLevel } : {}),
      },
    });

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'user.status.change',
      targetType: 'student',
      targetId: id,
      detail: {
        from: { status: user.status, trustLevel: user.trustLevel },
        to: { status: input.status ?? user.status, trustLevel: input.trustLevel ?? user.trustLevel },
        reason: input.reason,
      },
      ipHash: hashIp(ip),
    });
  }

  /** 生成一次性重置码，管理员线下转交；系统不存明文。 */
  async resetPassword(id: string, reason: string, admin: { id: string }, ip: string): Promise<string> {
    const user = await this.prisma.studentUser.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw ApiException.notFound('账号不存在');

    const token = generateToken();
    await this.prisma.emailToken.create({
      data: {
        userId: id,
        type: 'RESET_PASSWORD',
        tokenHash: token.hashed,
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'user.password.reset',
      targetType: 'student',
      targetId: id,
      detail: { reason },
      ipHash: hashIp(ip),
    });
    return token.plain;
  }

  /** 注销并匿名化：历史问题保留但不再关联账号。 */
  async deleteAccount(id: string, reason: string, admin: { id: string }, ip: string): Promise<void> {
    const user = await this.prisma.studentUser.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw ApiException.notFound('账号不存在');

    await this.prisma.$transaction([
      this.prisma.question.updateMany({
        where: { userId: id },
        data: { userId: null, nickname: null },
      }),
      this.prisma.emailToken.deleteMany({ where: { userId: id } }),
      this.prisma.studentUser.update({
        where: { id },
        data: {
          username: `deleted_${id.slice(-10)}`,
          email: null,
          emailVerifiedAt: null,
          recoveryCodeHash: null,
          nickname: '已注销用户',
          region: null,
          districtCode: null,
          status: 'DELETED',
          deletedAt: new Date(),
        },
      }),
    ]);

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'user.delete',
      targetType: 'student',
      targetId: id,
      detail: { reason },
      ipHash: hashIp(ip),
    });
  }
}
