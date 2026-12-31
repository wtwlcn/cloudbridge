import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AdminStatsDto,
  AuditLogDto,
  SensitiveWordDto,
  SettingsUpdateInput,
  SiteSettingsDto,
} from '@yunqiao/shared';
import { PUBLIC_QUESTION_STATUSES, REGION_CODES } from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { hashPassword } from '../../common/crypto';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { SensitiveWordsService } from '../../common/sensitive-words.service';
import { SettingsService } from '../../common/settings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';

@Injectable()
export class AdminMiscService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
    private readonly settings: SettingsService,
    private readonly sensitive: SensitiveWordsService,
    private readonly audit: AuditService,
  ) {}

  async dashboard(): Promise<AdminStatsDto> {
    const [
      pending,
      publishedWaiting,
      answered,
      totalQuestions,
      studentCount,
      trend,
      byTopic,
      byRegion,
      recent,
    ] = await Promise.all([
      this.stats.countPending(),
      this.prisma.question.count({
        where: { status: 'PUBLISHED', deletedAt: null },
      }),
      this.prisma.question.count({
        where: { status: 'ANSWERED', deletedAt: null },
      }),
      this.prisma.question.count({ where: { deletedAt: null } }),
      this.prisma.studentUser.count({ where: { deletedAt: null } }),
      this.stats.getTrend(30),
      this.stats.getByTopic(),
      this.prisma.question.groupBy({
        by: ['region'],
        where: { status: { in: PUBLIC_QUESTION_STATUSES }, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          actorAdmin: { select: { displayName: true } },
          actorUser: { select: { username: true } },
        },
      }),
    ]);

    const regions = Object.fromEntries(REGION_CODES.map((code) => [code, 0])) as Record<
      (typeof REGION_CODES)[number],
      number
    >;
    for (const row of byRegion) regions[row.region] = row._count._all;

    return {
      pending,
      publishedWaiting,
      answered,
      totalQuestions,
      studentCount,
      trend,
      byTopic,
      byRegion: regions,
      recent: recent.map((log) => this.toAuditDto(log)),
    };
  }

  /* ------------------------------ 设置 ------------------------------ */

  async getSettings(): Promise<SiteSettingsDto> {
    return this.settings.getAll();
  }

  async updateSettings(
    input: SettingsUpdateInput,
    admin: { id: string },
    ip: string,
  ): Promise<SiteSettingsDto> {
    const updated = await this.settings.update(input);
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'settings.update',
      targetType: 'setting',
      detail: { fields: Object.keys(input) },
      ipHash: hashIp(ip),
    });
    return updated;
  }

  /* ---------------------------- 审计日志 ---------------------------- */

  async auditLogs(
    action: string | undefined,
    page: number,
    pageSize: number,
  ): Promise<{ items: AuditLogDto[]; total: number }> {
    const where: Prisma.AuditLogWhereInput = action ? { action } : {};
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          actorAdmin: { select: { displayName: true } },
          actorUser: { select: { username: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items: rows.map((log) => this.toAuditDto(log)), total };
  }

  /* ----------------------------- 敏感词 ----------------------------- */

  async listSensitiveWords(): Promise<SensitiveWordDto[]> {
    const rows = await this.prisma.sensitiveWord.findMany({ orderBy: { word: 'asc' } });
    return rows.map((row) => ({
      id: row.id,
      word: row.word,
      category: row.category,
      enabled: row.enabled,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async addSensitiveWord(
    input: { word: string; category: string; enabled: boolean },
    admin: { id: string },
    ip: string,
  ): Promise<SensitiveWordDto> {
    const row = await this.prisma.sensitiveWord.upsert({
      where: { word: input.word },
      create: input,
      update: { category: input.category, enabled: input.enabled },
    });
    this.sensitive.invalidate();
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'sensitive.word.upsert',
      targetType: 'sensitiveWord',
      targetId: row.id,
      ipHash: hashIp(ip),
    });
    return {
      id: row.id,
      word: row.word,
      category: row.category,
      enabled: row.enabled,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async deleteSensitiveWord(id: string, admin: { id: string }, ip: string): Promise<void> {
    await this.prisma.sensitiveWord.delete({ where: { id } }).catch(() => {
      throw ApiException.notFound('词条不存在');
    });
    this.sensitive.invalidate();
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'sensitive.word.delete',
      targetType: 'sensitiveWord',
      targetId: id,
      ipHash: hashIp(ip),
    });
  }

  /* ----------------------------- 管理员 ----------------------------- */

  async listAdmins() {
    const rows = await this.prisma.adminUser.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    return rows.map((row) => ({
      ...row,
      lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async createAdmin(
    input: { username: string; password: string; displayName: string; role: 'SUPERADMIN' | 'EDITOR' },
    admin: { id: string },
    ip: string,
  ) {
    const exists = await this.prisma.adminUser.findUnique({ where: { username: input.username } });
    if (exists) throw ApiException.validation('用户名已存在');

    const created = await this.prisma.adminUser.create({
      data: {
        username: input.username,
        passwordHash: await hashPassword(input.password),
        displayName: input.displayName,
        role: input.role,
      },
      select: { id: true, username: true, displayName: true, role: true },
    });

    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'admin.create',
      targetType: 'admin',
      targetId: created.id,
      detail: { role: created.role },
      ipHash: hashIp(ip),
    });
    return created;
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
