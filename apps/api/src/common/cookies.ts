import type { Request, Response } from 'express';

export const STUDENT_COOKIE = 'yq_user';
export const ADMIN_COOKIE = 'yq_admin';
export const STUDENT_CSRF_COOKIE = 'yq_csrf';
export const ADMIN_CSRF_COOKIE = 'yq_admin_csrf';
export const LOCALE_COOKIE = 'yq_locale';

const isProd = process.env.NODE_ENV === 'production';

function baseOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeMs,
  };
}

export const STUDENT_SESSION_MS = 24 * 60 * 60 * 1000;
export const STUDENT_REMEMBER_MS = 7 * 24 * 60 * 60 * 1000;
export const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;

export function setStudentCookie(res: Response, token: string, remember: boolean): void {
  res.cookie(STUDENT_COOKIE, token, baseOptions(remember ? STUDENT_REMEMBER_MS : STUDENT_SESSION_MS));
}

export function setAdminCookie(res: Response, token: string): void {
  res.cookie(ADMIN_COOKIE, token, baseOptions(ADMIN_SESSION_MS));
}

export function clearStudentCookie(res: Response): void {
  res.clearCookie(STUDENT_COOKIE, { path: '/' });
}

export function clearAdminCookie(res: Response): void {
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
}

/** CSRF 双提交：Cookie 可被前端读取，另需在 X-CSRF-Token 头里回传。 */
export function setCsrfCookie(res: Response, name: string, token: string): void {
  res.cookie(name, token, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: STUDENT_REMEMBER_MS,
  });
}

export function readCookie(req: Request, name: string): string | undefined {
  const value = (req.cookies as Record<string, string | undefined> | undefined)?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
