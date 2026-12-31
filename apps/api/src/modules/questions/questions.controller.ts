import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  createQuestionSchema,
  myQuestionQuerySchema,
  publicQuestionQuerySchema,
} from '@yunqiao/shared';
import {
  CurrentStudent,
  RateLimit,
  type AuthenticatedStudent,
  type RequestWithAuth,
} from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { resolveLocale } from '../../common/locale';
import { OptionalStudentGuard } from '../../common/optional-student.guard';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { paged } from '../../common/response';
import { StudentAuthGuard } from '../../common/student-auth.guard';
import { ZodPipe } from '../../common/zod.pipe';
import { QuestionsService } from './questions.service';

@Controller('questions')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async list(
    @Query(new ZodPipe(publicQuestionQuerySchema)) query: typeof publicQuestionQuerySchema._type,
    @Req() req: RequestWithAuth,
  ) {
    const { items, total } = await this.questions.listPublic(query, resolveLocale(req));
    return paged(items, query.page, query.pageSize, total);
  }

  /** 必须声明在 :id 之前，否则会被当成问题 ID。 */
  @Get('mine')
  @UseGuards(StudentAuthGuard)
  async mine(
    @Query(new ZodPipe(myQuestionQuerySchema)) query: typeof myQuestionQuerySchema._type,
    @CurrentStudent() student: AuthenticatedStudent,
    @Req() req: RequestWithAuth,
  ) {
    const { items, total } = await this.questions.listMine(student.id, query, resolveLocale(req));
    return paged(items, query.page, query.pageSize, total);
  }

  @Post()
  @UseGuards(StudentAuthGuard, RateLimitGuard)
  @RateLimit(
    { scope: 'ip', limit: 5, windowMs: 60 * 60_000, name: 'ask' },
    { scope: 'user', limit: 60, windowMs: 60_000, name: 'student-write' },
  )
  async create(
    @Body(new ZodPipe(createQuestionSchema)) body: typeof createQuestionSchema._type,
    @CurrentStudent() student: AuthenticatedStudent,
    @Req() req: RequestWithAuth,
  ) {
    return this.questions.create(body, student, clientIp(req));
  }

  @Get(':id')
  @UseGuards(OptionalStudentGuard)
  async detail(@Param('id') id: string, @Req() req: RequestWithAuth) {
    return this.questions.getPublicDetail(id.slice(0, 40), resolveLocale(req), req.student?.id);
  }
}
