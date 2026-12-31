import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { RateLimit, type RequestWithAuth } from '../../common/decorators';
import { resolveLocale } from '../../common/locale';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { KnowledgeService } from './knowledge.service';

@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get()
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 120, windowMs: 60_000, name: 'read' })
  async list(@Req() req: RequestWithAuth) {
    return this.knowledge.listActiveAnnouncements(resolveLocale(req));
  }
}