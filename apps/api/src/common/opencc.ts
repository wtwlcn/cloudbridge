import * as OpenCC from 'opencc-js';

/** 简体 → 香港繁体（s2hk）。原文永久保留，转换稿只是草稿。 */
const s2hk = OpenCC.Converter({ from: 'cn', to: 'hk' });

export function toTraditional(text: string): string {
  return s2hk(text);
}
