import { Module } from '@nestjs/common';
import { AnnouncementsController } from './announcements.controller';
import { KnowledgeController } from './knowledge.controller';
import { KnowledgeService } from './knowledge.service';

@Module({
  controllers: [KnowledgeController, AnnouncementsController],
  providers: [KnowledgeService],
})
export class KnowledgeModule {}