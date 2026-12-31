import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { ADMIN_COOKIE, readCookie } from './cookies';
import { ROLES_KEY, type AuthenticatedAdmin, type RequestWithAuth } from './decorators';
import { ApiException } from './errors';

export const JWT_ADMIN_AUDIENCE = 'admin';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuth>();
    const token = readCookie(req, ADMIN_COOKIE);
    if (!token) throw ApiException.unauthorized();

    let payload: { sub?: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: process.env.JWT_ADMIN_SECRET ?? 'dev-insecure-admin-secret',
        audience: JWT_ADMIN_AUDIENCE,
      });
    } catch {
      throw ApiException.unauthorized('后台登录已失效');
    }
    if (!payload.sub) throw ApiException.unauthorized();

    const admin = await this.prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: { id: true, username: true, displayName: true, role: true, isActive: true },
    });
    if (!admin || !admin.isActive) throw ApiException.unauthorized('后台登录已失效');

    const roles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles && roles.length > 0 && !roles.includes(admin.role)) {
      throw ApiException.forbidden('当前账号没有该操作权限');
    }

    const current: AuthenticatedAdmin = {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      role: admin.role,
    };
    req.admin = current;
    return true;
  }
}
