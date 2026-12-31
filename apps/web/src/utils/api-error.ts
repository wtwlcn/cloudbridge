import { ApiError } from '@/api/http';

type Translate = (key: string, params?: Record<string, string | number>) => string;

/**
 * 把接口错误映射为界面文案：优先用错误码对应的本地化文本，
 * 字段级错误（details 里带 path 与 message 代码）也走同一套 key。
 */
export function errorMessage(error: unknown, t: Translate): string {
  if (error instanceof ApiError) {
    const key = `errors.${error.code}`;
    const translated = t(key);
    if (translated !== key) return translated;
    if (error.code === 'VALIDATION_ERROR') return t('errors.VALIDATION_ERROR');
    return t('errors.INTERNAL_ERROR');
  }
  if (error instanceof Error && error.message) return error.message;
  return t('errors.INTERNAL_ERROR');
}

/** 字段级错误：details 形如 [{ path, message }]，message 本身是错误码 key。 */
export function fieldErrors(error: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!(error instanceof ApiError)) return result;
  if (!Array.isArray(error.details)) return result;
  for (const item of error.details as Array<{ path?: string; message?: string }>) {
    const field = (item.path ?? '').split('.')[0] ?? '';
    const code = item.message ?? 'VALIDATION_ERROR';
    if (field) result[field] = code;
  }
  return result;
}
