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
  adminKnowledgeQuerySchema,
  articlePatchSchema,
  articleUpsertSchema,
} from '@yunqiao/shared';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import { CurrentAdmin, RateLimit, type AuthenticatedAdmin } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { paged } from '../../common/response';
import { ZodPipe } from '../../common/zod.pipe';
import { AdminKnowledgeService } from './admin-knowledge.service';

const ADMIN_WRITE = { scope: 'user' as const, limit: 300, windowMs: 60_000, name: 'admin-write' };

/** 知识文章管理：SUPERADMIN 与 EDITOR 都可操作。 */
@Controller('admin/knowledge')
@UseGuards(AdminAuthGuard, RateLimitGuard)
export class AdminKnowledgeController {
  constructor(private readonly knowledge: AdminKnowledgeService) {}

  @Get()
  async list(
    @Query(new ZodPipe(adminKnowledgeQuerySchema)) query: typeof adminKnowledgeQuerySchema._type,
  ) {
    const { items, total } = await this.knowledge.list(query);
    return paged(items, query.page, query.pageSize, total);
  }

  @Post()
  @RateLimit(ADMIN_WRITE)
  async create(
    @Body(new ZodPipe(articleUpsertSchema)) body: typeof articleUpsertSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.knowledge.create(body, admin, clientIp(req));
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return this.knowledge.get(id.slice(0, 40));
  }

  @Patch(':id')
  @RateLimit(ADMIN_WRITE)
  async patch(
    @Param('id') id: string,
    @Body(new ZodPipe(articlePatchSchema)) body: typeof articlePatchSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.knowledge.patch(id.slice(0, 40), body, admin, clientIp(req));
  }

  @Delete(':id')
  @RateLimit(ADMIN_WRITE)
  async delete(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.knowledge.delete(id.slice(0, 40), admin, clientIp(req));
    return { deleted: true };
  }
}