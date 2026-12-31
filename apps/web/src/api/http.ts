import type { ApiErrorBody, PageMeta } from '@yunqiao/shared';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  readonly retryAfterSeconds?: number;

  constructor(code: string, message: string, status: number, details?: unknown, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  query?: Query;
  body?: unknown;
  locale?: string;
  /** 后台接口用 yq_admin_csrf，学生接口用 yq_csrf。 */
  scope?: 'student' | 'admin';
  signal?: AbortSignal;
}

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

function buildQuery(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

const BASE = '/api/v1';

async function ensureCsrfToken(scope: 'student' | 'admin'): Promise<string | undefined> {
  const cookieName = scope === 'admin' ? 'yq_admin_csrf' : 'yq_csrf';
  const existing = readCookie(cookieName);
  if (existing) return existing;

  const path = scope === 'admin' ? `${BASE}/admin/auth/csrf` : `${BASE}/auth/csrf`;
  try {
    const res = await fetch(path, { credentials: 'same-origin' });
    const json = (await res.json()) as { ok?: boolean; data?: { token?: string } };
    if (json.ok && json.data?.token) return json.data.token;
  } catch {
    // 拿不到就让后端按缺 CSRF 处理
  }
  return readCookie(cookieName);
}

let unauthorizedHandler: ((scope: 'student' | 'admin') => void) | null = null;
export function setUnauthorizedHandler(handler: (scope: 'student' | 'admin') => void): void {
  unauthorizedHandler = handler;
}

export async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  const scope = options.scope ?? 'student';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.locale) headers['Accept-Language'] = options.locale;

  const upper = method.toUpperCase();
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(upper);

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (unsafe) {
    const token = await ensureCsrfToken(scope);
    if (token) headers['X-CSRF-Token'] = token;
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${buildQuery(options.query)}`, {
      method: upper,
      headers,
      credentials: 'same-origin',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    throw new ApiError('NETWORK_ERROR', '网络已断开，请检查连接后重试', 0);
  }

  const contentType = res.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? ((await res.json()) as { ok?: boolean; data?: T; meta?: PageMeta; error?: ApiErrorBody }) : null;

  if (!res.ok || !payload?.ok) {
    const err = payload?.error;
    const code = err?.code ?? (res.status === 401 ? 'UNAUTHORIZED' : res.status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR');
    const retryAfterHeader = res.headers.get('retry-after');
    const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;

    // 只有“会话失效”（UNAUTHORIZED）才交给全局未登录处理；登录接口的 INVALID_CREDENTIALS 留给表单提示。
    const sessionInvalid = res.status === 401 && code === 'UNAUTHORIZED';
    if (sessionInvalid && path.startsWith(scope === 'admin' ? '/admin' : '/auth/me')) {
      unauthorizedHandler?.(scope);
    }
    if (sessionInvalid && scope === 'admin') {
      unauthorizedHandler?.('admin');
    }
    throw new ApiError(code, err?.message ?? '请求失败', res.status, err?.details, retryAfterSeconds);
  }

  return { data: payload.data as T, meta: payload.meta };
}

export const get = <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options);
export const post = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('POST', path, { ...options, body: body ?? {} });
export const patch = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('PATCH', path, { ...options, body: body ?? {} });
export const put = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('PUT', path, { ...options, body: body ?? {} });
export const del = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  request<T>('DELETE', path, { ...options, body });
