import type { Locale } from '@yunqiao/shared';

const INTL_LOCALE: Record<Locale, string> = {
  'zh-CN': 'zh-CN',
  'zh-TW': 'zh-HK',
};

const DATE_OPTS: Intl.DateTimeFormatOptions = {
  timeZone: 'Asia/Hong_Kong',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
};

const DATETIME_OPTS: Intl.DateTimeFormatOptions = {
  timeZone: 'Asia/Hong_Kong',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
};

const TIME_OPTS: Intl.DateTimeFormatOptions = {
  timeZone: 'Asia/Hong_Kong',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
};

export function formatDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], DATE_OPTS).format(date);
}

export function formatDateTime(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], DATETIME_OPTS).format(date);
}

export function formatTime(iso: string | Date | null | undefined, locale: Locale): string {
  if (!iso) return '';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], TIME_OPTS).format(date);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}
