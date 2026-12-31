import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_COOKIE, readCookie } from './cookies';
import type { AuthenticatedStudent, RequestWithAuth } from './decorators';
import { ApiException } from './errors';

export const JWT_USER_AUDIENCE = 'user';

@Injectable()
export class StudentAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuth>();
    const token = readCookie(req, STUDENT_COOKIE);
    if (!token) throw ApiException.unauthorized();

    let payload: { sub?: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: process.env.JWT_USER_SECRET ?? 'dev-insecure-user-secret',
        audience: JWT_USER_AUDIENCE,
      });
    } catch {
      throw ApiException.unauthorized('登录状态已失效');
    }
    if (!payload.sub) throw ApiException.unauthorized();

    const user = await this.prisma.studentUser.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        nickname: true,
        status: true,
        trustLevel: true,
        region: true,
        districtCode: true,
        deletedAt: true,
      },
    });
    if (!user || user.deletedAt) throw ApiException.unauthorized('登录状态已失效');
    if (user.status === 'BANNED' || user.status === 'DELETED') {
      throw ApiException.forbidden('账号已被限制使用，如有疑问请联系站点管理员');
    }

    const student: AuthenticatedStudent = {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      status: user.status,
      trustLevel: user.trustLevel,
      region: user.region,
      districtCode: user.districtCode,
    };
    req.student = student;
    return true;
  }
}
