import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export const RAW_RESPONSE = 'rawResponse';
export const RawResponse = () => SetMetadata(RAW_RESPONSE, true);

export interface PagedPayload<T> {
  __envelope: true;
  data: T;
  meta: { page: number; pageSize: number; total: number };
}

/** 把分页结果包成 { data, meta }，由拦截器统一加 ok。 */
export function paged<T>(
  items: T[],
  page: number,
  pageSize: number,
  total: number,
): PagedPayload<{ items: T[] }> {
  return { __envelope: true, data: { items }, meta: { page, pageSize, total } };
}

/**
 * 统一响应外壳：成功 { ok: true, data, meta? }。
 * 标注 @RawResponse() 的路由（CSV 下载等）原样返回。
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const raw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (raw) return next.handle();

    return next.handle().pipe(
      map((value) => {
        if (value && typeof value === 'object' && '__envelope' in value) {
          const payload = value as PagedPayload<unknown>;
          return { ok: true, data: payload.data, meta: payload.meta };
        }
        return { ok: true, data: value ?? null };
      }),
    );
  }
}
