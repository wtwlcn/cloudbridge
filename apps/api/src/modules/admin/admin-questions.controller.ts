import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  adminQuestionPatchSchema,
  adminQuestionQuerySchema,
  answerUpsertSchema,
  closeQuestionSchema,
  rejectQuestionSchema,
} from '@yunqiao/shared';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import { CurrentAdmin, RateLimit, type AuthenticatedAdmin } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { resolveLocale } from '../../common/locale';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { paged } from '../../common/response';
import { ZodPipe } from '../../common/zod.pipe';
import { AdminQuestionsService } from './admin-questions.service';

const ADMIN_WRITE = { scope: 'user' as const, limit: 300, windowMs: 60_000, name: 'admin-write' };

@Controller('admin')
@UseGuards(AdminAuthGuard, RateLimitGuard)
export class AdminQuestionsController {
  constructor(private readonly questions: AdminQuestionsService) {}

  @Get('questions')
  async list(
    @Query(new ZodPipe(adminQuestionQuerySchema)) query: typeof adminQuestionQuerySchema._type,
    @Req() req: Request,
  ) {
    const { items, total } = await this.questions.list(query, resolveLocale(req));
    return paged(items, query.page, query.pageSize, total);
  }

  @Get('questions/:id')
  async detail(@Param('id') id: string, @Req() req: Request) {
    return this.questions.detail(id.slice(0, 40), resolveLocale(req));
  }

  @Post('questions/:id/approve')
  @HttpCode(200)
  @RateLimit(ADMIN_WRITE)
  async approve(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.approve(id.slice(0, 40), admin, clientIp(req));
    return { approved: true };
  }

  @Post('questions/:id/reject')
  @HttpCode(200)
  @RateLimit(ADMIN_WRITE)
  async reject(
    @Param('id') id: string,
    @Body(new ZodPipe(rejectQuestionSchema)) body: typeof rejectQuestionSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.reject(id.slice(0, 40), body, admin, clientIp(req));
    return { rejected: true };
  }

  @Patch('questions/:id')
  @RateLimit(ADMIN_WRITE)
  async patch(
    @Param('id') id: string,
    @Body(new ZodPipe(adminQuestionPatchSchema)) body: typeof adminQuestionPatchSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.patch(id.slice(0, 40), body, admin, clientIp(req));
    return { updated: true };
  }

  @Post('questions/:id/close')
  @HttpCode(200)
  @RateLimit(ADMIN_WRITE)
  async close(
    @Param('id') id: string,
    @Body(new ZodPipe(closeQuestionSchema)) body: typeof closeQuestionSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.close(id.slice(0, 40), body.reason, admin, clientIp(req));
    return { closed: true };
  }

  @Post('questions/:id/reopen')
  @HttpCode(200)
  @RateLimit(ADMIN_WRITE)
  async reopen(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.reopen(id.slice(0, 40), admin, clientIp(req));
    return { reopened: true };
  }

  @Delete('questions/:id')
  @RateLimit(ADMIN_WRITE)
  async remove(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.softDelete(id.slice(0, 40), admin, clientIp(req));
    return { deleted: true };
  }

  @Post('questions/:id/answers')
  @RateLimit(ADMIN_WRITE)
  async createAnswer(
    @Param('id') id: string,
    @Body(new ZodPipe(answerUpsertSchema)) body: typeof answerUpsertSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.questions.createAnswer(id.slice(0, 40), body, admin, clientIp(req));
  }

  @Patch('answers/:id')
  @RateLimit(ADMIN_WRITE)
  async patchAnswer(
    @Param('id') id: string,
    @Body(new ZodPipe(answerUpsertSchema)) body: typeof answerUpsertSchema._type,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.patchAnswer(id.slice(0, 40), body, admin, clientIp(req));
    return { updated: true };
  }

  @Delete('answers/:id')
  @RateLimit(ADMIN_WRITE)
  async deleteAnswer(
    @Param('id') id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.questions.deleteAnswer(id.slice(0, 40), admin, clientIp(req));
    return { deleted: true };
  }
}
