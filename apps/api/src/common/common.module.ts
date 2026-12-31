import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminAuthGuard } from './admin-auth.guard';
import { AuditService } from './audit.service';
import { CsrfGuard } from './csrf.guard';
import { OptionalStudentGuard } from './optional-student.guard';
import { RateLimitGuard } from './rate-limit.guard';
import { RateLimitService } from './rate-limit.service';
import { SensitiveWordsService } from './sensitive-words.service';
import { SettingsService } from './settings.service';
import { StudentAuthGuard } from './student-auth.guard';
import { TurnstileService } from './turnstile.service';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [
    AuditService,
    RateLimitService,
    SettingsService,
    SensitiveWordsService,
    TurnstileService,
    StudentAuthGuard,
    OptionalStudentGuard,
    AdminAuthGuard,
    RateLimitGuard,
    CsrfGuard,
  ],
  exports: [
    JwtModule,
    AuditService,
    RateLimitService,
    SettingsService,
    SensitiveWordsService,
    TurnstileService,
    StudentAuthGuard,
    OptionalStudentGuard,
    AdminAuthGuard,
    RateLimitGuard,
    CsrfGuard,
  ],
})
export class CommonModule {}
