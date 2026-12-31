import type { AnnouncementDto, ArticleListItemDto, Locale } from '@yunqiao/shared';
import { excerptOf } from '../questions/question.mapper';

export interface ArticleRow {
  slug: string;
  category: string;
  titleZhCn: string;
  titleZhTw: string;
  excerptZhCn: string | null;
  excerptZhTw: string | null;
  contentZhCn: string;
  contentZhTw: string;
  coverUrl: string | null;
  publishedAt: Date | null;
}

/** 阅读时长：按每分钟约 400 字估算，至少 1 分钟。 */
export function readingMinutesOf(content: string): number {
  return Math.max(1, Math.ceil(content.length / 400));
}

/** 文章是人工双语文案，直接按语言取稿，不走 OpenCC。 */
export function pickArticleContent(row: ArticleRow, locale: Locale): string {
  return locale === 'zh-TW' && row.contentZhTw.length > 0 ? row.contentZhTw : row.contentZhCn;
}

export function toArticleListItem(row: ArticleRow, locale: Locale): ArticleListItemDto {
  const tw = locale === 'zh-TW';
  const content = pickArticleContent(row, locale);
  const excerpt = tw ? row.excerptZhTw : row.excerptZhCn;
  return {
    slug: row.slug,
    category: row.category as ArticleListItemDto['category'],
    title: tw ? row.titleZhTw : row.titleZhCn,
    excerpt: excerpt && excerpt.length > 0 ? excerpt : excerptOf(content),
    readingMinutes: readingMinutesOf(content),
    coverUrl: row.coverUrl ?? '',
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  };
}

export interface AnnouncementRow {
  id: string;
  titleZhCn: string;
  titleZhTw: string;
  bodyZhCn: string | null;
  bodyZhTw: string | null;
  link: string | null;
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
}

/** 公告可见性：isActive 且当前时间落在窗口内，null 边界视为不限。 */
export function isAnnouncementVisible(row: AnnouncementRow, now: Date): boolean {
  if (!row.isActive) return false;
  if (row.startsAt && row.startsAt.getTime() > now.getTime()) return false;
  if (row.endsAt && row.endsAt.getTime() < now.getTime()) return false;
  return true;
}

export function toAnnouncementDto(row: AnnouncementRow, locale: Locale): AnnouncementDto {
  const tw = locale === 'zh-TW';
  return {
    id: row.id,
    title: tw ? row.titleZhTw : row.titleZhCn,
    body: (tw ? row.bodyZhTw : row.bodyZhCn) ?? '',
    link: row.link ?? '',
  };
}