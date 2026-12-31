import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import { knowledgeQuerySchema } from '@yunqiao/shared';
import { RateLimit, type RequestWithAuth } from '../../common/decorators';
import { resolveLocale } from '../../common/locale';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { paged } from '../../common/response';
import { ZodPipe } from '../../common/zod.pipe';
import { KnowledgeService } from './knowledge.service';

@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get()
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async list(
    @Query(new ZodPipe(knowledgeQuerySchema)) query: typeof knowledgeQuerySchema._type,
    @Req() req: RequestWithAuth,
  ) {
    const { items, total } = await this.knowledge.listPublic(query, resolveLocale(req));
    return paged(items, query.page, query.pageSize, total);
  }

  @Get(':slug')
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async detail(@Param('slug') slug: string, @Req() req: RequestWithAuth) {
    return this.knowledge.getPublicDetail(slug.slice(0, 80), resolveLocale(req));
  }
}