#!/usr/bin/env node
/**
 * 语言包 key 对齐检查：zh-CN 与 zh-TW 的 key 集合必须完全一致（规划 §5.9）。
 * 缺失、只在一边存在、或值留空都会失败。
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'apps', 'web', 'src', 'locales');
const FILES = { 'zh-CN': join(DIR, 'zh-CN.json'), 'zh-TW': join(DIR, 'zh-TW.json') };

function flatten(value, prefix = '', out = new Map()) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

const missing = [];
const loaded = {};

for (const [locale, file] of Object.entries(FILES)) {
  if (!existsSync(file)) {
    console.error(`缺少语言包：${file}`);
    process.exit(1);
  }
  loaded[locale] = flatten(JSON.parse(readFileSync(file, 'utf8')));
}

const cnKeys = new Set(loaded['zh-CN'].keys());
const twKeys = new Set(loaded['zh-TW'].keys());

for (const key of cnKeys) if (!twKeys.has(key)) missing.push(`zh-TW 缺少 ${key}`);
for (const key of twKeys) if (!cnKeys.has(key)) missing.push(`zh-CN 缺少 ${key}`);

for (const [locale, map] of Object.entries(loaded)) {
  for (const [key, value] of map) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      missing.push(`${locale}.${key} 的值为空`);
    }
  }
}

if (missing.length > 0) {
  console.error(`语言包检查未通过（${missing.length} 项）：`);
  for (const item of missing.slice(0, 50)) console.error(`  - ${item}`);
  process.exit(1);
}

console.log(`语言包对齐：${cnKeys.size} 个 key，两种语言一致`);
