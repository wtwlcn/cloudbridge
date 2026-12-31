import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { CommonModule } from './common/common.module';
import { CsrfGuard } from './common/csrf.guard';
import { ResponseInterceptor } from './common/response';
import { PrismaModule } from './prisma/prisma.module';
import { AdminModule } from './modules/admin/admin.module';
import { AdminAuthModule } from './modules/admin-auth/admin-auth.module';
import { BootstrapModule } from './modules/bootstrap/bootstrap.module';
import { DistrictsModule } from './modules/districts/districts.module';
import { EventsCoreModule } from './modules/events/events-core.module';
import { EventsModule } from './modules/events/events.module';
import { HealthModule } from './modules/health/health.module';
import { KnowledgeModule } from './modules/knowledge/knowledge.module';
import { QuestionsModule } from './modules/questions/questions.module';
import { StatsModule } from './modules/stats/stats.module';
import { StudentAuthModule } from './modules/student-auth/student-auth.module';
import { CleanupService } from './common/cleanup.service';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    CommonModule,
    EventsCoreModule,
    HealthModule,
    DistrictsModule,
    StatsModule,
    EventsModule,
    BootstrapModule,
    QuestionsModule,
    KnowledgeModule,
    StudentAuthModule,
    AdminAuthModule,
    AdminModule,
  ],
  providers: [
    CleanupService,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
  ],
})
export class AppModule {}
