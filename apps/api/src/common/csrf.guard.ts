import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { ADMIN_COOKIE, ADMIN_CSRF_COOKIE, STUDENT_COOKIE, STUDENT_CSRF_COOKIE, readCookie } from './cookies';
import { ApiException } from './errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * 写操作防护（规划 §7.6）：
 * 1. 带登录 Cookie 的写请求必须通过 CSRF 双提交校验（Cookie + X-CSRF-Token 头）；
 * 2. 所有写请求都校验 Origin 与站点同源。
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) return true;

    const origin = req.headers.origin;
    if (typeof origin === 'string' && origin.length > 0) {
      const allowed = [
        process.env.PUBLIC_ORIGIN,
        process.env.ADMIN_ORIGIN,
        `${req.protocol}://${req.headers.host ?? ''}`,
      ].filter((v): v is string => typeof v === 'string' && v.length > 0);
      if (!allowed.includes(origin)) {
        throw ApiException.forbidden('来源不被信任');
      }
    }

    const header = req.headers['x-csrf-token'];
    const headerToken = Array.isArray(header) ? header[0] : header;

    // 后台路由只认后台会话，其余路由只认学生会话；
    // 两者 Cookie 可能同时存在于同一浏览器（管理员本机也登录了学生账号）。
    const isAdminRoute = (req.originalUrl ?? req.url ?? '').includes('/api/v1/admin');
    const hasSession = isAdminRoute
      ? Boolean(readCookie(req, ADMIN_COOKIE))
      : Boolean(readCookie(req, STUDENT_COOKIE));
    if (!hasSession) return true;

    const cookieToken = readCookie(req, isAdminRoute ? ADMIN_CSRF_COOKIE : STUDENT_CSRF_COOKIE);
    if (!headerToken || !cookieToken || !safeEqual(headerToken, cookieToken)) {
      throw ApiException.forbidden('CSRF 校验失败');
    }

    return true;
  }
}
