import { describe, expect, it } from 'vitest';
import { toTraditional } from './opencc';
import { detectPiiHints } from './pii';
import {
  generateRecoveryCode,
  normalizeRecoveryCode,
  sha256,
} from './crypto';
import { sanitizeMarkdownHtml } from './sanitize';

describe('OpenCC 简体 → 香港繁体', () => {
  it('转换常用字形', () => {
    expect(toTraditional('飞机为什么能飞')).toBe('飛機為什麼能飛');
    expect(toTraditional('这个软件可以在线搜索')).toBe('這個軟件可以在線搜索');
  });

  // OpenCC s2hk 只做字形转换，不做用词改写（搜索→搜尋、信息→資訊这类要靠港澳成员人工审校，见术语表附录 C）
  it('不改变用词，只转字形', () => {
    expect(toTraditional('搜索资料')).toBe('搜索資料');
    expect(toTraditional('质量很好')).toBe('質量很好');
  });
});

describe('恢复码', () => {
  it('格式为 4 组 4 位，去掉短横线后哈希一致', () => {
    const code = generateRecoveryCode();
    expect(code.plain).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(sha256(normalizeRecoveryCode(code.plain))).toBe(code.hashed);
  });

  it('忽略大小写与短横线', () => {
    expect(normalizeRecoveryCode('abcd-efgh')).toBe('ABCDEFGH');
  });
});

describe('PII 启发式提示', () => {
  it('识别邮箱与长数字', () => {
    const hints = detectPiiHints('联系我 test@example.com 或 12345678');
    expect(hints).toContain('疑似邮箱');
    expect(hints).toContain('连续 8 位以上数字');
  });

  it('普通句子不误报', () => {
    expect(detectPiiHints('飞机为什么能飞？我在物理课学到重力。')).toEqual([]);
  });
});

describe('Markdown HTML 清洗', () => {
  it('保留白名单标签', () => {
    const html = sanitizeMarkdownHtml('<p><strong>结论</strong> <a href="https://example.com">链接</a></p>');
    expect(html).toContain('<strong>结论</strong>');
    expect(html).toContain('rel="nofollow noopener noreferrer"');
  });

  it('去掉脚本、事件属性与 javascript: 链接', () => {
    const html = sanitizeMarkdownHtml(
      '<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a>',
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
  });
});
