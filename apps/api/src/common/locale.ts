import type { Request } from 'express';
import type { Locale } from '@yunqiao/shared';
import { DEFAULT_LOCALE } from '@yunqiao/shared';

export function isLocale(value: unknown): value is Locale {
  return value === 'zh-CN' || value === 'zh-TW';
}

/**
 * 语言优先级：?locale= > Accept-Language > 默认简体。
 * zh-HK / zh-TW / zh-MO 归为繁体，其余 zh-* 归为简体。
 */
export function resolveLocale(req: Request): Locale {
  const query = req.query?.locale;
  if (isLocale(query)) return query;

  const header = req.headers['accept-language'];
  if (typeof header === 'string' && header.length > 0) {
    const tags = header
      .split(',')
      .map((part) => part.split(';')[0]?.trim().toLowerCase() ?? '')
      .filter(Boolean);
    for (const tag of tags) {
      if (tag.startsWith('zh-hk') || tag.startsWith('zh-tw') || tag.startsWith('zh-mo')) {
        return 'zh-TW';
      }
      if (tag.startsWith('zh')) return 'zh-CN';
    }
  }
  return DEFAULT_LOCALE;
}

/** 繁体界面优先展示转换稿。 */
export function preferTraditional(locale: Locale): boolean {
  return locale === 'zh-TW';
}
