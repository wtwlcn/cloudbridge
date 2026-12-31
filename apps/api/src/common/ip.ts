import type { Request } from 'express';
import { sha256 } from './crypto';

const IP_HASH_SALT = process.env.IP_HASH_SALT ?? 'dev-insecure-ip-salt';

/**
 * 取客户端 IP。仅在直接暴露于公网或可信反代后使用；
 * Nginx 会覆盖 X-Real-IP / X-Forwarded-For，避免伪造。
 */
export function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length > 0) return realIp;
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]!.trim();
  }
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}

/** 原始 IP 不落库：加盐 SHA-256 后只存哈希，用于限流与风控。 */
export function hashIp(ip: string): string {
  return sha256(`${IP_HASH_SALT}:${ip}`);
}
