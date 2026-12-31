import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { ApiException } from './errors';

/**
 * 统一失败外壳：{ ok: false, error: { code, message, details? } }。
 * 不向客户端暴露堆栈、SQL 或文件路径。
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ApiException) {
      const status = exception.getStatus();
      if (exception.retryAfterSeconds) {
        res.setHeader('Retry-After', String(exception.retryAfterSeconds));
      }
      res.status(status).json({
        ok: false,
        error: { code: exception.code, message: exception.message, details: exception.details },
      });
      return;
    }

    if (exception instanceof ZodError) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: '请求参数不合法',
          details: exception.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message =
        typeof body === 'string' ? body : ((body as { message?: string })?.message ?? '请求失败');
      res.status(status).json({
        ok: false,
        error: {
          code: status === 404 ? 'NOT_FOUND' : status === 401 ? 'UNAUTHORIZED' : 'VALIDATION_ERROR',
          message,
        },
      });
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.message : '未知异常',
      exception instanceof Error ? exception.stack : undefined,
    );
    res.status(500).json({
      ok: false,
      error: { code: 'INTERNAL_ERROR', message: '服务器内部错误' },
    });
  }
}
