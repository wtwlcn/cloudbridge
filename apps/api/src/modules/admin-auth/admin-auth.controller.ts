import { Controller, Get, HttpCode, Post, Body, Req, Res, UseGuards } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { adminLoginSchema } from '@yunqiao/shared';
import { AdminAuthGuard } from '../../common/admin-auth.guard';
import {
  ADMIN_CSRF_COOKIE,
  clearAdminCookie,
  setAdminCookie,
  setCsrfCookie,
} from '../../common/cookies';
import { CurrentAdmin, RateLimit, type AuthenticatedAdmin } from '../../common/decorators';
import { clientIp } from '../../common/ip';
import { RateLimitGuard } from '../../common/rate-limit.guard';
import { ZodPipe } from '../../common/zod.pipe';
import { AdminAuthService } from './admin-auth.service';

function issueCsrf(res: Response): string {
  const token = randomBytes(24).toString('base64url');
  setCsrfCookie(res, ADMIN_CSRF_COOKIE, token);
  return token;
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Get('csrf')
  csrf(@Res({ passthrough: true }) res: Response) {
    return { token: issueCsrf(res) };
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ scope: 'ip', limit: 5, windowMs: 15 * 60_000, name: 'admin-login' })
  async login(
    @Body(new ZodPipe(adminLoginSchema)) body: typeof adminLoginSchema._type,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { profile, token } = await this.auth.login(body, clientIp(req));
    setAdminCookie(res, token);
    return { profile, csrfToken: issueCsrf(res) };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(AdminAuthGuard)
  async logout(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(admin.id, clientIp(req));
    clearAdminCookie(res);
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(AdminAuthGuard)
  async me(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.auth.me(admin.id);
  }
}
