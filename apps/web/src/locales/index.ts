import { createI18n } from 'vue-i18n';
import type { Locale } from '@yunqiao/shared';
import zhCN from './zh-CN.json';
import zhTW from './zh-TW.json';

export const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'zh-TW': zhTW,
  },
  missingWarn: false,
  fallbackWarn: false,
});

export function setI18nLocale(locale: Locale): void {
  i18n.global.locale.value = locale;
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

/** 首次访问的语言判断：Cookie > 浏览器语言（zh-HK/zh-TW/zh-MO → 繁体，其余简体）。 */
export function detectLocale(): Locale {
  if (typeof document !== 'undefined') {
    const cookie = document.cookie
      .split('; ')
      .find((part) => part.startsWith('yq_locale='));
    if (cookie) {
      const value = decodeURIComponent(cookie.slice('yq_locale='.length));
      if (value === 'zh-CN' || value === 'zh-TW') return value;
    }
  }
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('zh-hk') || lang.startsWith('zh-tw') || lang.startsWith('zh-mo')) {
      return 'zh-TW';
    }
  }
  return 'zh-CN';
}

export function rememberLocale(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.cookie = `yq_locale=${locale}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}
