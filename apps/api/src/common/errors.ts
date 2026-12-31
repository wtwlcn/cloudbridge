import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorCode } from '@yunqiao/shared';

/** 业务错误码 → HTTP 状态码（规划 §7.1）。 */
export const ERROR_STATUS: Record<ErrorCode, HttpStatus> = {
  VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
  UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  CAPTCHA_FAILED: HttpStatus.BAD_REQUEST,
  ACCOUNT_LOCKED: HttpStatus.LOCKED,
  QUOTA_EXCEEDED: HttpStatus.TOO_MANY_REQUESTS,
  CONTENT_REJECTED: HttpStatus.UNPROCESSABLE_ENTITY,
  INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};

/**
 * 统一业务异常。message 是给开发与日志看的兜底说明，
 * 前端按 code 做本地化，不依赖 message。
 */
export class ApiException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
    readonly retryAfterSeconds?: number,
  ) {
    super({ code, message, details }, ERROR_STATUS[code]);
  }

  static validation(message: string, details?: unknown): ApiException {
    return new ApiException('VALIDATION_ERROR', message, details);
  }

  static unauthorized(message = '未登录或登录已过期'): ApiException {
    return new ApiException('UNAUTHORIZED', message);
  }

  /** 登录时用户名/密码错误：与“未登录/会话失效”（UNAUTHORIZED）区分，前端据此提示。 */
  static invalidCredentials(message = '用户名或密码错误'): ApiException {
    return new ApiException('INVALID_CREDENTIALS', message);
  }

  static forbidden(message = '没有权限'): ApiException {
    return new ApiException('FORBIDDEN', message);
  }

  static notFound(message = '资源不存在'): ApiException {
    return new ApiException('NOT_FOUND', message);
  }

  static rateLimited(message: string, retryAfterSeconds: number): ApiException {
    return new ApiException('RATE_LIMITED', message, undefined, retryAfterSeconds);
  }
}
