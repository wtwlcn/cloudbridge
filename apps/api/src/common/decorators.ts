import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { AdminRole, RegionCode, TrustLevel, UserStatus } from '@yunqiao/shared';

export interface AuthenticatedStudent {
  id: string;
  username: string;
  nickname: string;
  status: UserStatus;
  trustLevel: TrustLevel;
  region: RegionCode | null;
  districtCode: string | null;
}

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  displayName: string;
  role: AdminRole;
}

/**
 * 带上认证结果的请求类型。
 * 不用 `declare module 'express-serve-static-core'` 做模块增强：
 * pnpm 隔离依赖下该类型包不是直接依赖，增强声明不会与 express 的 Request 合并。
 */
export interface RequestWithAuth extends Request {
  student?: AuthenticatedStudent;
  admin?: AuthenticatedAdmin;
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentStudent = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedStudent | undefined =>
    ctx.switchToHttp().getRequest<RequestWithAuth>().student,
);

export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedAdmin | undefined =>
    ctx.switchToHttp().getRequest<RequestWithAuth>().admin,
);

export interface RateLimitOptions {
  /** ip：按客户端 IP；user：按登录账号；both：两者都限。 */
  scope: 'ip' | 'user' | 'both';
  limit: number;
  windowMs: number;
  /** 追加到限流键上的名字，避免不同接口共用同一桶。 */
  name: string;
}

export const RATE_LIMIT_KEY = 'rateLimit';
export const RateLimit = (...options: RateLimitOptions[]) => SetMetadata(RATE_LIMIT_KEY, options);
