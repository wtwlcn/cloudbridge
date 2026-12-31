/**
 * 把参考站（航空科普互动站）的样式合并为云桥 legacy.css：
 * 1) 每条选择器限定在 .legacy-host 之下，不污染云桥全局样式；
 * 2) 追加一段主题覆盖，把参考站的“蓝天渐变 + 玻璃拟态”映射到云桥 token（纸白/墨/深青/信号橙）。
 * 参考站只读，不修改其文件。
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');
const refCssDir = resolve(repo, '../航空科普互动站/src/styles');
const outFile = resolve(repo, 'apps/web/src/legacy/legacy.css');
const postcssDir = resolve(repo, 'node_modules/.pnpm');
const postcssPkg = readdirSync(postcssDir).find((d) => d.startsWith('postcss@'));
if (!existsSync(refCssDir)) throw new Error(`找不到参考站样式目录：${refCssDir}`);
const postcss = (await import(pathToFileURL(resolve(postcssDir, postcssPkg, 'node_modules/postcss/lib/postcss.mjs')).href)).default;

const FILES = ['01-base.css', '02-components.css', '03-structure.css', '05-modules.css'];
const ROOT_ALIASES = new Set([':root', 'html', 'body']);

function scopeSelector(sel) {
  const s = sel.trim();
  if (!s) return s;
  const first = s.split(/[\s>+~]/)[0];
  if (ROOT_ALIASES.has(first)) {
    // :root / html / body 开头的规则都收敛到宿主本身
    return s.replace(/^(:root|html|body)\b/, '.legacy-host');
  }
  return `.legacy-host ${s}`;
}

function scopeRoot(root) {
  root.walkRules((rule) => {
    if (rule.parent && rule.parent.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    rule.selectors = rule.selectors.map(scopeSelector);
  });
}

let combined = '';
for (const file of FILES) {
  combined += `\n/* ===== ${file} ===== */\n` + readFileSync(resolve(refCssDir, file), 'utf8') + '\n';
}

const root = postcss.parse(combined, { from: undefined });
scopeRoot(root);

const THEME = `
/* ===== 云桥主题覆盖：航图 + 飞行手册配色（纸白/墨/深青/信号橙，无渐变、无玻璃、无阴影） ===== */
.legacy-host {
  --sky-50: #f7f4ec;
  --sky-100: #e9efe9;
  --sky-200: #cbdcd6;
  --sky-300: #9fc2ba;
  --sky-400: #4f857b;
  --sky-500: #123f3b;
  --sky-600: #0e332f;
  --navy-700: #161a1b;
  --navy-800: #161a1b;
  --navy-900: #161a1b;
  --sun-300: #e5c3ad;
  --sun-400: #b5462a;
  --sun-500: #9c3a22;
  --coral-400: #c2573a;
  --coral-500: #b5462a;
  --mint-400: #2f6f66;
  --mint-500: #1b544d;
  --violet-500: #123f3b; /* 禁用紫/蓝紫 */
  --pink-500: #b5462a;
  --ink: #161a1b;
  --ink-2: #3d4344;
  --ink-3: #5e645f;
  --surface: #fbf8f0;
  --surface-2: #f4f0e6;
  --surface-3: #ebe5d6;
  --line: #d6d0c2;
  --line-strong: #bfb8a6;
  --page-bg: #f4f0e6;
  --topbar-bg: #f4f0e6;
  --glass: #fbf8f0;
  --radius-xl: 8px;
  --radius-lg: 8px;
  --radius-md: 6px;
  --radius-sm: 4px;
  --shadow-sm: none;
  --shadow-md: none;
  --shadow-lg: none;
  --font: var(--font-body);
  --mono: var(--font-mono);
  --ease: cubic-bezier(0.2, 0, 0, 1);
  font-family: var(--font);
  color: var(--ink);
  line-height: 1.6;
  min-height: 0;
  background: var(--c-paper);
  overflow-x: clip;
}
.legacy-host .card,
.legacy-host .seg,
.legacy-host .chip,
.legacy-host .btn,
.legacy-host .icon-btn,
.legacy-host .tab,
.legacy-host .pill,
.legacy-host .s3d-tip,
.legacy-host .s3d-panel .seg,
.legacy-host .s3d-top .seg {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  box-shadow: none !important;
}
.legacy-host .s3d-stage {
  background: var(--c-paper);
  border: 1px solid var(--c-line);
}
.legacy-host .s3d-panel,
.legacy-host .s3d-tip,
.legacy-host .card {
  background: var(--c-surface);
  border-color: var(--c-line);
}
/* 参考站的渐变按钮/进度条改为平面色，符合云桥“无渐变”约束 */
.legacy-host .btn-primary { background: var(--sky-500); color: var(--c-surface); border-color: var(--sky-500); }
.legacy-host .btn-primary:hover { background: var(--sky-600); }
.legacy-host .btn-sun { background: var(--sun-400); color: #fff; border-color: var(--sun-400); }
.legacy-host .btn-mint { background: var(--mint-500); color: #fff; border-color: var(--mint-500); }
.legacy-host .progress { background: var(--line); }
.legacy-host .progress > i,
.legacy-host .progress.sky > i { background: var(--sky-500); }
.legacy-host input[type="range"]::-webkit-slider-runnable-track { background: var(--sky-300); }
.legacy-host input[type="range"]::-moz-range-track { background: var(--sky-300); }
.legacy-host input[type="range"]::-moz-range-progress { background: var(--sky-500); }
.legacy-host input[type="range"]::-moz-range-thumb { background: var(--c-surface); border-color: var(--sky-500); }
.legacy-host .part-card { animation: none; }
.legacy-host.min-height-fix { min-height: 0; }
`;

root.append(postcss.parse(THEME, { from: undefined }));
root.walkComments((c) => {
  c.remove();
});

const out = `/* 自动生成：scripts/scope-legacy-css.mjs。来源为参考站 航空科普互动站/src/styles（只读），请勿手改。 */\n` + root.toString();
writeFileSync(outFile, out, 'utf8');
console.log(`legacy.css 已生成：${out.split('\n').length} 行，${(out.length / 1024).toFixed(1)} KB`);
