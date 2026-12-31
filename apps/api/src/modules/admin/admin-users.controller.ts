import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  adminResetPasswordSchema,
  adminUserPatchSchema,
  adminUserQuerySchema,
} from '@yunqiao/shared';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import { CurrentAdmin, RateLimit, Roles, type AuthenticatedAdmin } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { paged } from '../../common/response';
import { ZodPipe } from '../../common/zod.pipe';
import { AdminUsersService } from './admin-users.service';

const ADMIN_WRITE = { scope: 'user' as const, limit: 300, windowMs: 60_000, name: 'admin-write' };

@Controller('admin/users')
@UseGuards(AdminAuthGuard, RateLimitGuard)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  async list(@Query(new ZodPipe(adminUserQuerySchema)) query: typeof adminUserQuerySchema._type) {
    const { items, total } = await this.users.list(query);
    return paged(items, query.page, query.pageSize, total);
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    return this.users.detail(id.slice(0, 40));
  }

  /** 禁言 / 封禁 / 解封 / 信任等级：仅 SUPERADMIN（规划 §8.1）。 */
  @Patch(':id')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async patch(
    @Param('id') id: string,
    @Body(new ZodPipe(adminUserPatchSchema)) body: typeof adminUserPatchSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.users.patch(id.slice(0, 40), body, admin, clientIp(req));
    return { updated: true };
  }

  @Post(':id/reset-password')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async resetPassword(
    @Param('id') id: string,
    @Body(new ZodPipe(adminResetPasswordSchema)) body: typeof adminResetPasswordSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    const resetCode = await this.users.resetPassword(id.slice(0, 40), body.reason, admin, clientIp(req));
    return { resetCode };
  }

  @Delete(':id')
  @Roles('SUPERADMIN')
  @RateLimit(ADMIN_WRITE)
  async remove(
    @Param('id') id: string,
    @Body(new ZodPipe(adminResetPasswordSchema)) body: typeof adminResetPasswordSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.users.deleteAccount(id.slice(0, 40), body.reason, admin, clientIp(req));
    return { deleted: true };
  }
}
