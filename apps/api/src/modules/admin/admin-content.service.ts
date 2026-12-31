import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { DISTRICT_BY_CODE } from '@yunqiao/shared';
import type {
  AdminAnnouncementDto,
  AnnouncementPatchInput,
  AnnouncementUpsertInput,
  InviteCodeCreateInput,
  InviteCodeDto,
  InviteCodePatchInput,
  RegionCode,
} from '@yunqiao/shared';
import { AuditService } from '../../common/audit.service';
import { ApiException } from '../../common/errors';
import { hashIp } from '../../common/ip';
import { PrismaService } from '../../prisma/prisma.service';

type AdminLike = { id: string };

/** 自动生成邀请码：8 位大写字母数字（去掉易混淆的 0/O/1/I）。 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(): string {
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** 只给分区没给地区时，按分区字典补齐地区归属。 */
export function resolveInviteRegion(input: {
  region?: RegionCode;
  districtCode?: string;
}): RegionCode | null {
  if (input.region) return input.region;
  if (input.districtCode) return DISTRICT_BY_CODE[input.districtCode]?.region ?? null;
  return null;
}

function toAnnouncement(row: {
  id: string;
  titleZhCn: string;
  titleZhTw: string;
  bodyZhCn: string | null;
  bodyZhTw: string | null;
  link: string | null;
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): AdminAnnouncementDto {
  return {
    id: row.id,
    titleZhCn: row.titleZhCn,
    titleZhTw: row.titleZhTw,
    bodyZhCn: row.bodyZhCn ?? '',
    bodyZhTw: row.bodyZhTw ?? '',
    link: row.link ?? '',
    isActive: row.isActive,
    startsAt: row.startsAt ? row.startsAt.toISOString() : null,
    endsAt: row.endsAt ? row.endsAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toInviteCode(row: {
  id: string;
  code: string;
  label: string;
  region: RegionCode | null;
  districtCode: string | null;
  maxUses: number;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
  createdAt: Date;
}): InviteCodeDto {
  return {
    id: row.id,
    code: row.code,
    label: row.label,
    region: row.region,
    districtCode: row.districtCode,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(value);
}

@Injectable()
export class AdminContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /* ------------------------------ 公告 ------------------------------ */

  async listAnnouncements(): Promise<AdminAnnouncementDto[]> {
    const rows = await this.prisma.announcement.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(toAnnouncement);
  }

  async createAnnouncement(
    input: AnnouncementUpsertInput,
    admin: AdminLike,
    ip: string,
  ): Promise<AdminAnnouncementDto> {
    this.assertWindow(input.startsAt, input.endsAt);
    const row = await this.prisma.announcement.create({
      data: {
        titleZhCn: input.titleZhCn,
        titleZhTw: input.titleZhTw,
        bodyZhCn: input.bodyZhCn || null,
        bodyZhTw: input.bodyZhTw || null,
        link: input.link || null,
        isActive: input.isActive,
        startsAt: toDate(input.startsAt) ?? null,
        endsAt: toDate(input.endsAt) ?? null,
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'announcement.create',
      targetType: 'announcement',
      targetId: row.id,
      detail: { isActive: row.isActive },
      ipHash: hashIp(ip),
    });
    return toAnnouncement(row);
  }

  async patchAnnouncement(
    id: string,
    input: AnnouncementPatchInput,
    admin: AdminLike,
    ip: string,
  ): Promise<AdminAnnouncementDto> {
    const existing = await this.prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw ApiException.notFound('公告不存在');

    const startsAt = input.startsAt !== undefined ? toDate(input.startsAt) : existing.startsAt;
    const endsAt = input.endsAt !== undefined ? toDate(input.endsAt) : existing.endsAt;
    this.assertWindow(startsAt, endsAt);

    const row = await this.prisma.announcement.update({
      where: { id },
      data: {
        ...(input.titleZhCn !== undefined ? { titleZhCn: input.titleZhCn } : {}),
        ...(input.titleZhTw !== undefined ? { titleZhTw: input.titleZhTw } : {}),
        ...(input.bodyZhCn !== undefined ? { bodyZhCn: input.bodyZhCn || null } : {}),
        ...(input.bodyZhTw !== undefined ? { bodyZhTw: input.bodyZhTw || null } : {}),
        ...(input.link !== undefined ? { link: input.link || null } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.startsAt !== undefined ? { startsAt: toDate(input.startsAt) } : {}),
        ...(input.endsAt !== undefined ? { endsAt: toDate(input.endsAt) } : {}),
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'announcement.edit',
      targetType: 'announcement',
      targetId: id,
      detail: { fields: Object.keys(input) },
      ipHash: hashIp(ip),
    });
    return toAnnouncement(row);
  }

  async deleteAnnouncement(id: string, admin: AdminLike, ip: string): Promise<void> {
    await this.prisma.announcement.delete({ where: { id } }).catch(() => {
      throw ApiException.notFound('公告不存在');
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'announcement.delete',
      targetType: 'announcement',
      targetId: id,
      ipHash: hashIp(ip),
    });
  }

  private assertWindow(
    startsAt: Date | null | undefined | string,
    endsAt: Date | null | undefined | string,
  ): void {
    const s = typeof startsAt === 'string' ? new Date(startsAt) : startsAt;
    const e = typeof endsAt === 'string' ? new Date(endsAt) : endsAt;
    if (s && e && e.getTime() <= s.getTime()) {
      throw ApiException.validation('结束时间必须晚于开始时间', { endsAt: 'WINDOW_INVALID' });
    }
  }

  /* ----------------------------- 邀请码 ----------------------------- */

  async listInviteCodes(): Promise<InviteCodeDto[]> {
    const rows = await this.prisma.inviteCode.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(toInviteCode);
  }

  async createInviteCode(
    input: InviteCodeCreateInput,
    admin: AdminLike,
    ip: string,
  ): Promise<InviteCodeDto> {
    let code = input.code;
    if (code) {
      const clash = await this.prisma.inviteCode.findUnique({ where: { code } });
      if (clash) throw ApiException.validation('邀请码已存在', { code });
    } else {
      // 自动生成并查重，最多重试 10 次。
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = generateInviteCode();
        const clash = await this.prisma.inviteCode.findUnique({
          where: { code: candidate },
          select: { id: true },
        });
        if (!clash) {
          code = candidate;
          break;
        }
      }
      if (!code) throw new ApiException('INTERNAL_ERROR', '邀请码生成失败，请重试');
    }

    const row = await this.prisma.inviteCode.create({
      data: {
        code,
        label: input.label,
        region: resolveInviteRegion(input),
        districtCode: input.districtCode ?? null,
        maxUses: input.maxUses,
        expiresAt: toDate(input.expiresAt) ?? null,
        createdByAdminId: admin.id,
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'invite.code.create',
      targetType: 'inviteCode',
      targetId: row.id,
      detail: { region: row.region, districtCode: row.districtCode, maxUses: row.maxUses },
      ipHash: hashIp(ip),
    });
    return toInviteCode(row);
  }

  async patchInviteCode(
    id: string,
    input: InviteCodePatchInput,
    admin: AdminLike,
    ip: string,
  ): Promise<InviteCodeDto> {
    const existing = await this.prisma.inviteCode.findUnique({ where: { id } });
    if (!existing) throw ApiException.notFound('邀请码不存在');

    const row = await this.prisma.inviteCode.update({
      where: { id },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.maxUses !== undefined ? { maxUses: input.maxUses } : {}),
        ...(input.expiresAt !== undefined ? { expiresAt: toDate(input.expiresAt) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'invite.code.edit',
      targetType: 'inviteCode',
      targetId: id,
      detail: { fields: Object.keys(input) },
      ipHash: hashIp(ip),
    });
    return toInviteCode(row);
  }

  /**
   * 删除邀请码：已有学生引用时不物理删除（保住引用与统计），
   * 改为停用并告知调用方。
   */
  async deleteInviteCode(
    id: string,
    admin: AdminLike,
    ip: string,
  ): Promise<{ deleted: boolean; deactivated?: boolean; referencedBy?: number }> {
    const existing = await this.prisma.inviteCode.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw ApiException.notFound('邀请码不存在');

    const referencedBy = await this.prisma.studentUser.count({ where: { inviteCodeId: id } });
    if (referencedBy > 0) {
      await this.prisma.inviteCode.update({ where: { id }, data: { isActive: false } });
      await this.audit.log({
        actorType: 'ADMIN',
        actorAdminId: admin.id,
        action: 'invite.code.deactivate',
        targetType: 'inviteCode',
        targetId: id,
        detail: { referencedBy },
        ipHash: hashIp(ip),
      });
      return { deleted: false, deactivated: true, referencedBy };
    }

    await this.prisma.inviteCode.delete({ where: { id } });
    await this.audit.log({
      actorType: 'ADMIN',
      actorAdminId: admin.id,
      action: 'invite.code.delete',
      targetType: 'inviteCode',
      targetId: id,
      ipHash: hashIp(ip),
    });
    return { deleted: true };
  }
}