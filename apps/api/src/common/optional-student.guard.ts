import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_COOKIE, readCookie } from './cookies';
import type { AuthenticatedStudent, RequestWithAuth } from './decorators';
import { JWT_USER_AUDIENCE } from './student-auth.guard';

/**
 * 公开接口上的可选登录态：Cookie 有效就带上身份（用于「我的问题」可见性），
 * 无效或缺失则按游客处理，不抛 401。
 */
@Injectable()
export class OptionalStudentGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithAuth>();
    const token = readCookie(req, STUDENT_COOKIE);
    if (!token) return true;

    try {
      const payload = await this.jwt.verifyAsync<{ sub?: string }>(token, {
        secret: process.env.JWT_USER_SECRET ?? 'dev-insecure-user-secret',
        audience: JWT_USER_AUDIENCE,
      });
      if (!payload.sub) return true;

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
      if (!user || user.deletedAt || user.status === 'BANNED' || user.status === 'DELETED') {
        return true;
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
    } catch {
      // 过期或伪造的 Cookie 视为游客。
    }
    return true;
  }
}
