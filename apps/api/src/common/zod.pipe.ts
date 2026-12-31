import { ArgumentMetadata, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodTypeAny } from 'zod';
import { ApiException } from './errors';

/**
 * Zod 校验管道：请求体 / 查询 / 路径参数全部过 schema，未知字段直接拒绝。
 * 失败时抛 ApiException(VALIDATION_ERROR)，由全局过滤器转成统一外壳。
 */
@Injectable()
export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodTypeAny) {}

  transform(value: unknown, _metadata: ArgumentMetadata): unknown {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) {
      throw ApiException.validation(
        '请求参数不合法',
        result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      );
    }
    return result.data;
  }
}

export const zodBody = (schema: ZodTypeAny) => new ZodPipe(schema);
