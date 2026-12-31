/**
 * 个人信息启发式提示：只用于后台审核页高亮，不自动拒绝。
 * 命中的片段由审核人判断是否需要驳回。
 */
const PATTERNS: { key: string; label: string; regex: RegExp }[] = [
  { key: 'phone', label: '疑似电话号码', regex: /(?<!\d)(?:\+?852|\+?853)?[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g },
  { key: 'longDigits', label: '连续 8 位以上数字', regex: /\d{8,}/g },
  { key: 'email', label: '疑似邮箱', regex: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
  { key: 'hkid', label: '疑似香港身份证号', regex: /\b[A-Z]{1,2}\d{6}\(?[0-9A]\)?\b/g },
  { key: 'wechat', label: '疑似社交账号', regex: /(?:微信|wechat|whatsapp|ig|instagram|小红书)\s*[:：]?\s*[\w.-]{4,}/gi },
];

export function detectPiiHints(text: string): string[] {
  const hints = new Set<string>();
  for (const { label, regex } of PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(text)) hints.add(label);
  }
  return [...hints];
}
