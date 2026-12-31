import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  profilePatchSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@yunqiao/shared';
import {
  STUDENT_CSRF_COOKIE,
  clearStudentCookie,
  setCsrfCookie,
  setStudentCookie,
} from '../../common/cookies';
import { CurrentStudent, RateLimit, type AuthenticatedStudent } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { StudentAuthGuard } from '../../common/student-auth.guard';
import { ZodPipe } from '../../common/zod.pipe';
import { StudentAuthService } from './student-auth.service';

function issueCsrf(res: Response): string {
  const token = randomBytes(24).toString('base64url');
  setCsrfCookie(res, STUDENT_CSRF_COOKIE, token);
  return token;
}

@Controller('auth')
export class StudentAuthController {
  constructor(private readonly auth: StudentAuthService) {}

  @Get('csrf')
  csrf(@Res({ passthrough: true }) res: Response) {
    return { token: issueCsrf(res) };
  }

  @Post('register')
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 5, windowMs: 60 * 60_000, name: 'register' })
  async register(
    @Body(new ZodPipe(registerSchema)) body: typeof registerSchema._type,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { result, token } = await this.auth.register(body, clientIp(req));
    setStudentCookie(res, token, false);
    return { ...result, csrfToken: issueCsrf(res) };
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 5, windowMs: 15 * 60_000, name: 'login' })
  async login(
    @Body(new ZodPipe(loginSchema)) body: typeof loginSchema._type,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { profile, token } = await this.auth.login(body, clientIp(req));
    setStudentCookie(res, token, body.remember);
    return { profile, csrfToken: issueCsrf(res) };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(StudentAuthGuard)
  async logout(
    @CurrentStudent() student: AuthenticatedStudent,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(student.id, clientIp(req));
    clearStudentCookie(res);
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(StudentAuthGuard)
  async me(@CurrentStudent() student: AuthenticatedStudent) {
    return this.auth.toProfile(student.id);
  }

  @Patch('me')
  @UseGuards(StudentAuthGuard, RateLimitGuard)
  @RateLimit({ scope: 'user', limit: 60, windowMs: 60_000, name: 'student-write' })
  async patchMe(
    @Body(new ZodPipe(profilePatchSchema)) body: typeof profilePatchSchema._type,
    @CurrentStudent() student: AuthenticatedStudent,
    @Req() req: Request,
  ) {
    return this.auth.patchProfile(student.id, body, clientIp(req));
  }

  @Post('change-password')
  @HttpCode(200)
  @UseGuards(StudentAuthGuard, RateLimitGuard)
  @RateLimit({ scope: 'user', limit: 60, windowMs: 60_000, name: 'student-write' })
  async changePassword(
    @Body(new ZodPipe(changePasswordSchema)) body: typeof changePasswordSchema._type,
    @CurrentStudent() student: AuthenticatedStudent,
    @Req() req: Request,
  ) {
    await this.auth.changePassword(student.id, body, clientIp(req));
    return { changed: true };
  }

  @Post('forgot-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 3, windowMs: 60 * 60_000, name: 'forgot' })
  async forgot(
    @Body(new ZodPipe(forgotPasswordSchema)) body: typeof forgotPasswordSchema._type,
    @Req() req: Request,
  ) {
    return this.auth.forgotPassword(body, clientIp(req));
  }

  @Post('reset-password')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 5, windowMs: 60 * 60_000, name: 'reset' })
  async reset(
    @Body(new ZodPipe(resetPasswordSchema)) body: typeof resetPasswordSchema._type,
    @Req() req: Request,
  ) {
    await this.auth.resetPassword(body, clientIp(req));
    return { reset: true };
  }

  @Post('verify-email')
  @HttpCode(200)
  async verify(@Body(new ZodPipe(verifyEmailSchema)) body: typeof verifyEmailSchema._type) {
    await this.auth.verifyEmail(body.token);
    return { verified: true };
  }

  @Post('resend-verification')
  @HttpCode(200)
  @UseGuards(StudentAuthGuard, RateLimitGuard)
  @RateLimit({ scope: 'user', limit: 3, windowMs: 60 * 60_000, name: 'resend' })
  async resend(@CurrentStudent() student: AuthenticatedStudent) {
    return this.auth.resendVerification(student.id);
  }

  @Delete('me')
  @UseGuards(StudentAuthGuard, RateLimitGuard)
  @RateLimit({ scope: 'user', limit: 60, windowMs: 60_000, name: 'student-write' })
  async remove(
    @Body(new ZodPipe(deleteAccountSchema)) body: typeof deleteAccountSchema._type,
    @CurrentStudent() student: AuthenticatedStudent,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.deleteAccount(student.id, body.password, clientIp(req));
    clearStudentCookie(res);
    return { deleted: true };
  }
}
