import { INestApplication, RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/api-exception.filter';

/**
 * 组装应用（测试与启动共用）。全局前缀 /api/v1，健康检查留在 /api/health。
 * 响应外壳与 CSRF 守卫通过 AppModule 的 APP_INTERCEPTOR / APP_GUARD 注册。
 */
export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: 'api/health', method: RequestMethod.GET }],
  });

  const express = app.getHttpAdapter().getInstance();
  // Nginx 在最前面，X-Forwarded-For / X-Real-IP 由它覆盖写入。
  express.set('trust proxy', 1);
  express.disable('x-powered-by');

  app.use(cookieParser());
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  app.useGlobalFilters(new ApiExceptionFilter());

  await app.init();
  return app;
}
