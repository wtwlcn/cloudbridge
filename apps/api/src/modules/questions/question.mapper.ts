import { marked } from 'marked';
import type { Locale, QuestionListItemDto, AnswerDto, RegionCode } from '@yunqiao/shared';
import { sanitizeMarkdownHtml } from '../../common/sanitize';

marked.setOptions({ gfm: true, breaks: true });

/** Markdown → 白名单清洗后的 HTML。公开页只渲染这一份。 */
export function renderMarkdown(markdown: string): string {
  const html = marked.parse(markdown, { async: false }) as string;
  return sanitizeMarkdownHtml(html);
}

export interface QuestionRow {
  id: string;
  region: RegionCode;
  districtCode: string;
  topic: string;
  title: string;
  content: string;
  titleHk: string | null;
  contentHk: string | null;
  sourceLocale: 'ZH_CN' | 'ZH_TW';
  nickname: string | null;
  status: string;
  answerCount: number;
  viewCount: number;
  createdAt: Date;
  publishedAt: Date | null;
}

/**
 * 语言取稿：繁体界面优先用转换稿；转换稿缺失时回退原文。
 * isConverted 告诉前端「这是系统自动转换的，用词差异以原文为准」。
 */
export function pickText(
  original: string,
  hk: string | null,
  sourceLocale: 'ZH_CN' | 'ZH_TW',
  locale: Locale,
): { text: string; isConverted: boolean } {
  if (locale === 'zh-TW' && hk && hk.length > 0) {
    return { text: hk, isConverted: sourceLocale === 'ZH_CN' };
  }
  return { text: original, isConverted: false };
}

export function excerptOf(content: string, max = 90): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
}

export function toListItem(row: QuestionRow, locale: Locale): QuestionListItemDto {
  const title = pickText(row.title, row.titleHk, row.sourceLocale, locale);
  const content = pickText(row.content, row.contentHk, row.sourceLocale, locale);
  return {
    id: row.id,
    region: row.region,
    districtCode: row.districtCode,
    topic: row.topic as QuestionListItemDto['topic'],
    title: title.text,
    excerpt: excerptOf(content.text),
    nickname: row.nickname,
    status: row.status as QuestionListItemDto['status'],
    answerCount: row.answerCount,
    viewCount: row.viewCount,
    createdAt: row.createdAt.toISOString(),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    isConverted: title.isConverted,
  };
}

export interface AnswerRow {
  id: string;
  authorName: string;
  content: string;
  contentHk: string | null;
  isOfficial: boolean;
  createdAt: Date;
}

export function toAnswer(row: AnswerRow, locale: Locale): AnswerDto {
  const picked = pickText(row.content, row.contentHk, 'ZH_CN', locale);
  return {
    id: row.id,
    authorName: row.authorName,
    authorTitle: locale === 'zh-TW' ? '雲橋導師團' : '云桥导师团',
    content: picked.text,
    contentHtml: renderMarkdown(picked.text),
    isOfficial: row.isOfficial,
    createdAt: row.createdAt.toISOString(),
    isConverted: picked.isConverted,
  };
}
