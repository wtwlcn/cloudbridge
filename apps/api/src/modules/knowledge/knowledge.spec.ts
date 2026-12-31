import { describe, expect, it } from 'vitest';
import { sanitizeMarkdownHtml } from '../../common/sanitize';
import { generateInviteCode, resolveInviteRegion } from '../admin/admin-content.service';
import {
  isAnnouncementVisible,
  pickArticleContent,
  readingMinutesOf,
  toAnnouncementDto,
  toArticleListItem,
  type AnnouncementRow,
  type ArticleRow,
} from './knowledge.mapper';

const article: ArticleRow = {
  slug: 'demo-article',
  category: 'SPACE',
  titleZhCn: '简体标题',
  titleZhTw: '繁體標題',
  excerptZhCn: '简体摘要',
  excerptZhTw: '繁體摘要',
  contentZhCn: '简体正文'.repeat(100),
  contentZhTw: '繁體正文'.repeat(100),
  coverUrl: null,
  publishedAt: new Date('2026-12-01T00:00:00Z'),
};

const announcement: AnnouncementRow = {
  id: 'a1',
  titleZhCn: '简体公告',
  titleZhTw: '繁體公告',
  bodyZhCn: '简体正文',
  bodyZhTw: '繁體正文',
  link: '/zh-CN/qa',
  isActive: true,
  startsAt: null,
  endsAt: null,
};

describe('knowledge.mapper', () => {
  it('readingMinutesOf 按每 400 字 1 分钟，至少 1 分钟', () => {
    expect(readingMinutesOf('')).toBe(1);
    expect(readingMinutesOf('字'.repeat(400))).toBe(1);
    expect(readingMinutesOf('字'.repeat(401))).toBe(2);
    expect(readingMinutesOf('字'.repeat(800))).toBe(2);
    expect(readingMinutesOf('字'.repeat(801))).toBe(3);
  });

  it('pickArticleContent 繁体优先取繁体稿，缺失时回退简体', () => {
    expect(pickArticleContent(article, 'zh-TW')).toContain('繁體正文');
    expect(pickArticleContent(article, 'zh-CN')).toContain('简体正文');
    expect(pickArticleContent({ ...article, contentZhTw: '' }, 'zh-TW')).toContain('简体正文');
  });

  it('toArticleListItem 按语言选标题与摘要，摘要为空时从正文截取', () => {
    const tw = toArticleListItem(article, 'zh-TW');
    expect(tw.title).toBe('繁體標題');
    expect(tw.excerpt).toBe('繁體摘要');
    expect(tw.readingMinutes).toBe(1); // 正文 4 字 × 100 = 400 字，按 400 字/分钟为 1 分钟
    expect(tw.publishedAt).toBe('2026-12-01T00:00:00.000Z');

    const cn = toArticleListItem({ ...article, excerptZhCn: '' }, 'zh-CN');
    expect(cn.title).toBe('简体标题');
    expect(cn.excerpt.length).toBeGreaterThan(0);
    expect(cn.excerpt).not.toBe('简体摘要');
  });

  it('isAnnouncementVisible 校验激活状态与时间窗', () => {
    const now = new Date('2026-12-30T12:00:00Z');
    expect(isAnnouncementVisible(announcement, now)).toBe(true);
    expect(isAnnouncementVisible({ ...announcement, isActive: false }, now)).toBe(false);
    expect(isAnnouncementVisible({ ...announcement, startsAt: new Date('2026-12-31T00:00:00Z') }, now)).toBe(false);
    expect(isAnnouncementVisible({ ...announcement, endsAt: new Date('2026-12-29T00:00:00Z') }, now)).toBe(false);
    expect(
      isAnnouncementVisible(
        { ...announcement, startsAt: new Date('2026-12-01T00:00:00Z'), endsAt: new Date('2026-12-31T00:00:00Z') },
        now,
      ),
    ).toBe(true);
  });

  it('toAnnouncementDto 按语言取字段，空值回退为空串', () => {
    expect(toAnnouncementDto(announcement, 'zh-TW')).toEqual({
      id: 'a1',
      title: '繁體公告',
      body: '繁體正文',
      link: '/zh-CN/qa',
    });
    expect(toAnnouncementDto({ ...announcement, bodyZhCn: null, link: null }, 'zh-CN')).toEqual({
      id: 'a1',
      title: '简体公告',
      body: '',
      link: '',
    });
  });
});

describe('admin-content helpers', () => {
  it('generateInviteCode 生成 8 位、去除易混淆字符的大写码', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateInviteCode();
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    }
  });

  it('resolveInviteRegion 显式地区优先，否则按分区补地区', () => {
    expect(resolveInviteRegion({ region: 'MO', districtCode: 'HK-CW' })).toBe('MO');
    expect(resolveInviteRegion({ districtCode: 'HK-CW' })).toBe('HK');
    expect(resolveInviteRegion({ districtCode: 'MO-CAR' })).toBe('MO');
    expect(resolveInviteRegion({})).toBeNull();
    expect(resolveInviteRegion({ districtCode: 'UNKNOWN' })).toBeNull();
  });
});

describe('sanitizeMarkdownHtml', () => {
  it('允许 h2 小节标题，过滤脚本与图片', () => {
    const html = sanitizeMarkdownHtml('<h2>小节</h2><p>正文</p><script>alert(1)</script><img src="x">');
    expect(html).toContain('<h2>小节</h2>');
    expect(html).toContain('<p>正文</p>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
  });
});
