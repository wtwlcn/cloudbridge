import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  announcementPatchSchema,
  announcementUpsertSchema,
  inviteCodeCreateSchema,
  inviteCodePatchSchema,
} from '@yunqiao/shared';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import { CurrentAdmin, RateLimit, Roles, type AuthenticatedAdmin } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { ZodPipe } from '../../common/zod.pipe';
import { AdminContentService } from './admin-content.service';

const ADMIN_WRITE = { scope: 'user' as const, limit: 300, windowMs: 60_000, name: 'admin-write' };

/** 公告管理：SUPERADMIN 与 EDITOR 都可操作。 */
@Controller('admin/announcements')
@UseGuards(AdminAuthGuard, RateLimitGuard)
export class AdminAnnouncementsController {
  constructor(private readonly content: AdminContentService) {}

  @Get()
  async list() {
    return this.content.listAnnouncements();
  }

  @Post()
  @RateLimit(ADMIN_WRITE)
  async create(
    @Body(new ZodPipe(announcementUpsertSchema)) body: typeof announcementUpsertSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.content.createAnnouncement(body, admin, clientIp(req));
  }

  @Patch(':id')
  @RateLimit(ADMIN_WRITE)
  async patch(
    @Param('id') id: string,
    @Body(new ZodPipe(announcementPatchSchema)) body: typeof announcementPatchSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.content.patchAnnouncement(id.slice(0, 40), body, admin, clientIp(req));
  }

  @Delete(':id')
  @RateLimit(ADMIN_WRITE)
  async delete(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.content.deleteAnnouncement(id.slice(0, 40), admin, clientIp(req));
    return { deleted: true };
  }
}

/** 学校邀请码管理：仅 SUPERADMIN。 */
@Controller('admin/invite-codes')
@UseGuards(AdminAuthGuard, RateLimitGuard)
@Roles('SUPERADMIN')
export class AdminInviteCodesController {
  constructor(private readonly content: AdminContentService) {}

  @Get()
  async list() {
    return this.content.listInviteCodes();
  }

  @Post()
  @RateLimit(ADMIN_WRITE)
  async create(
    @Body(new ZodPipe(inviteCodeCreateSchema)) body: typeof inviteCodeCreateSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.content.createInviteCode(body, admin, clientIp(req));
  }

  @Patch(':id')
  @RateLimit(ADMIN_WRITE)
  async patch(
    @Param('id') id: string,
    @Body(new ZodPipe(inviteCodePatchSchema)) body: typeof inviteCodePatchSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.content.patchInviteCode(id.slice(0, 40), body, admin, clientIp(req));
  }

  @Delete(':id')
  @RateLimit(ADMIN_WRITE)
  async delete(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.content.deleteInviteCode(id.slice(0, 40), admin, clientIp(req));
  }
}