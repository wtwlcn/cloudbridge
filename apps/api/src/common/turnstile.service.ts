import { Injectable } from '@nestjs/common';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Turnstile 人机验证（规划 §10.4）：仅在配置了 TURNSTILE_SECRET_KEY 时启用，
 * 未配置（开发环境 / 港澳网络不可达时的回退）直接放行，由先审后发兜底。
 */
@Injectable()
export class TurnstileService {
  get enabled(): boolean {
    const key = process.env.TURNSTILE_SECRET_KEY;
    return typeof key === 'string' && key.length > 0;
  }

  async verify(token: string | undefined, remoteIp?: string): Promise<boolean> {
    if (!this.enabled) return true;
    if (!token) return false;

    const body = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY ?? '',
      response: token,
    });
    if (remoteIp) body.set('remoteip', remoteIp);

    try {
      const res = await fetch(VERIFY_URL, { method: 'POST', body });
      if (!res.ok) return false;
      const data = (await res.json()) as { success?: boolean };
      return data.success === true;
    } catch {
      // 验证服务不可达时放行，避免港澳网络波动导致正常学生无法提问。
      return true;
    }
  }
}
