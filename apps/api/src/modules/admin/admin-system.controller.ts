import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  auditLogQuerySchema,
  createAdminSchema,
  sensitiveWordSchema,
  settingsUpdateSchema,
} from '@yunqiao/shared';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import { CurrentAdmin, RateLimit, Roles, type AuthenticatedAdmin } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { paged } from '../../common/response';
import { ZodPipe } from '../../common/zod.pipe';
import { AdminMiscService } from './admin-misc.service';

const ADMIN_WRITE = { scope: 'user' as const, limit: 300, windowMs: 60_000, name: 'admin-write' };

@Controller('admin')
@UseGuards(AdminAuthGuard, RateLimitGuard)
export class AdminSystemController {
  constructor(private readonly misc: AdminMiscService) {}

  @Get('stats')
  async stats() {
    return this.misc.dashboard();
  }

  @Get('settings')
  async getSettings() {
    return this.misc.getSettings();
  }

  @Put('settings')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async updateSettings(
    @Body(new ZodPipe(settingsUpdateSchema)) body: typeof settingsUpdateSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.misc.updateSettings(body, admin, clientIp(req));
  }

  @Get('audit-logs')
  @Roles('SUPERADMIN')
  async auditLogs(@Query(new ZodPipe(auditLogQuerySchema)) query: typeof auditLogQuerySchema._type) {
    const { items, total } = await this.misc.auditLogs(query.action, query.page, query.pageSize);
    return paged(items, query.page, query.pageSize, total);
  }

  @Get('sensitive-words')
  async listWords() {
    return this.misc.listSensitiveWords();
  }

  @Post('sensitive-words')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async addWord(
    @Body(new ZodPipe(sensitiveWordSchema)) body: typeof sensitiveWordSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.misc.addSensitiveWord(body, admin, clientIp(req));
  }

  @Delete('sensitive-words/:id')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async deleteWord(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.misc.deleteSensitiveWord(id.slice(0, 40), admin, clientIp(req));
    return { deleted: true };
  }

  @Get('admins')
  @Roles('SUPERADMIN')
  async listAdmins() {
    return this.misc.listAdmins();
  }

  @Post('admins')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async createAdmin(
    @Body(new ZodPipe(createAdminSchema)) body: typeof createAdminSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.misc.createAdmin(body, admin, clientIp(req));
  }
}
