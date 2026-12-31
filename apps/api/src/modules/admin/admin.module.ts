import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { AdminContentService } from './admin-content.service';
import { AdminAnnouncementsController, AdminInviteCodesController } from './admin-content.controller';
import { AdminKnowledgeController } from './admin-knowledge.controller';
import { AdminKnowledgeService } from './admin-knowledge.service';
import { AdminQuestionsController } from './admin-questions.controller';
import { AdminQuestionsService } from './admin-questions.service';
import { AdminSystemController } from './admin-system.controller';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersService } from './admin-users.service';
import { AdminMiscService } from './admin-misc.service';

@Module({
  imports: [StatsModule],
  controllers: [
    AdminQuestionsController,
    AdminUsersController,
    AdminSystemController,
    AdminKnowledgeController,
    AdminAnnouncementsController,
    AdminInviteCodesController,
  ],
  providers: [
    AdminQuestionsService,
    AdminUsersService,
    AdminMiscService,
    AdminKnowledgeService,
    AdminContentService,
  ],
})
export class AdminModule {}
