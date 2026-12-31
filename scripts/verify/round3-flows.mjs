/**
 * 第三轮流程实测：后台登录 → 知识文章列表/编辑器 → 公告创建与公开站横幅 → 邀请码创建 → 带邀请码注册。
 * 结束时清理测试公告、邀请码；测试学生账号保留在本地库（仅本机便携 MySQL）。
 */
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const out = resolve(repo, 'docs/design/screens-round3');
mkdirSync(out, { recursive: true });

const BASE = process.env.YQ_BASE || 'http://127.0.0.1:4180';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const env = Object.fromEntries(
  readFileSync(resolve(repo, '.env'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')];
    }),
);

const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=swiftshader'] });
const report = { checks: [], errors: [], admin: null };
function check(name, ok, detail = '') {
  report.checks.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 200) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + String(detail).slice(0, 140) : ''}`);
}

async function newPage(viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: 'zh-CN' });
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401')) {
      report.errors.push(`[console ${page.url()}] ${m.text().slice(0, 200)}`);
    }
  });
  page.on('pageerror', (e) => report.errors.push(`[pageerror ${page.url()}] ${e.message.slice(0, 200)}`));
  return { ctx, page };
}

/* ------------------------------ 后台 ------------------------------ */
const admin = await newPage();
const ap = admin.page;
await ap.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle' });
await ap.fill('#admin-username', env.ADMIN_INIT_USERNAME);
await ap.fill('#admin-password', env.ADMIN_INIT_PASSWORD);
await ap.click('button[type=submit]');
await ap.waitForURL('**/admin', { timeout: 15000 });
check('后台登录', ap.url().endsWith('/admin'), ap.url());

await ap.goto(`${BASE}/admin/knowledge`, { waitUntil: 'networkidle' });
await ap.waitForTimeout(500);
const rows = await ap.locator('.admin-panel table tbody tr').count();
check('后台知识文章列表 8 篇', rows === 8, `rows=${rows}`);
await ap.screenshot({ path: resolve(out, 'admin-knowledge-1440.png'), fullPage: true });

await ap.locator('.admin-panel table tbody tr').first().getByRole('button', { name: '编辑' }).click();
await ap.waitForTimeout(300);
const slugVal = await ap.inputValue('#k-slug');
const contentLen = (await ap.inputValue('#k-content-cn')).length;
check('后台文章编辑器载入', slugVal.length > 3 && contentLen > 100, `slug=${slugVal} len=${contentLen}`);
await ap.screenshot({ path: resolve(out, 'admin-knowledge-edit-1440.png') });
await ap.getByRole('button', { name: '取消' }).click();

// 新建公告
const stamp = Date.now().toString(36);
await ap.goto(`${BASE}/admin/announcements`, { waitUntil: 'networkidle' });
await ap.getByRole('button', { name: '新建公告' }).click();
await ap.fill('#a-title-cn', `寒假宣讲预约开启 ${stamp}`);
await ap.fill('#a-title-tw', `寒假宣講預約開啟 ${stamp}`);
await ap.fill('#a-body-cn', '欢迎港澳同学在平台上提问，导师团会在 1–2 天内回复。');
await ap.fill('#a-body-tw', '歡迎港澳同學在平台上提問，導師團會在 1–2 天內回覆。');
await ap.fill('#a-link', '/zh-CN/knowledge');
await ap.getByRole('button', { name: '保存' }).click();
await ap.waitForTimeout(800);
const annCount = await ap.locator('table tbody tr').count();
check('后台创建公告', annCount >= 1, `rows=${annCount}`);
await ap.screenshot({ path: resolve(out, 'admin-announcements-1440.png'), fullPage: true });

// 新建邀请码
await ap.goto(`${BASE}/admin/invite-codes`, { waitUntil: 'networkidle' });
await ap.fill('#i-label', `测试中学 · 寒假宣讲 ${stamp}`);
await ap.selectOption('#i-region', 'HK');
await ap.selectOption('#i-district', 'HK-CW');
await ap.getByRole('button', { name: '创建邀请码' }).click();
await ap.waitForTimeout(900);
const codeText = await ap.locator('table tbody tr td.mono').first().innerText().catch(() => '');
const inviteCode = codeText.trim();
check('后台创建邀请码', /^[A-Z0-9-]{3,32}$/.test(inviteCode), inviteCode);
await ap.screenshot({ path: resolve(out, 'admin-invite-codes-1440.png'), fullPage: true });

/* ------------------------------ 公开站公告横幅 ------------------------------ */
const pub = await newPage();
const pp = pub.page;
await pp.goto(`${BASE}/zh-CN/`, { waitUntil: 'networkidle' });
await pp.waitForTimeout(600);
const annBar = pp.locator('.announce');
check('公开站显示公告横幅', (await annBar.count()) === 1 && (await annBar.innerText()).includes('寒假宣讲预约开启'));
await pp.screenshot({ path: resolve(out, 'home-with-announce-1440.png') });
await pp.locator('.announce__close').click();
check('关闭公告后横幅消失', (await pp.locator('.announce').count()) === 0);

const twView = await newPage(); // 新开无痕上下文：不受上一个会话“已关闭公告”的 sessionStorage 影响
await twView.page.goto(`${BASE}/zh-TW/knowledge`, { waitUntil: 'networkidle' });
await twView.page.waitForTimeout(500);
const twAnn = await twView.page.locator('.announce').innerText().catch(() => '');
check('繁体站点显示繁体公告', twAnn.includes('寒假宣講預約開啟'), twAnn.slice(0, 40));
await twView.ctx.close();

/* ------------------------------ 邀请码注册 ------------------------------ */
const username = `flow_${stamp}`;
await pp.goto(`${BASE}/zh-CN/register?invite=${encodeURIComponent(inviteCode)}`, { waitUntil: 'networkidle' });
await pp.waitForTimeout(400);
const prefill = await pp.inputValue('#reg-invite');
check('注册页预填邀请码', prefill === inviteCode, prefill);
await pp.fill('#reg-username', username);
await pp.fill('#reg-nickname', '流程测试');
await pp.fill('#reg-password', 'test1234');
await pp.fill('#reg-confirm', 'test1234');
await pp.locator('form input[type=checkbox]').check();
await pp.waitForTimeout(3200); // 提交耗时校验需 ≥ 3000ms
await pp.click('form button[type=submit]');
await pp.waitForSelector('.recovery-code', { timeout: 15000 });
const recovery = (await pp.locator('.recovery-code').innerText()).trim();
check('注册成功并展示恢复码', recovery.length >= 8, `len=${recovery.length}`);
await pp.screenshot({ path: resolve(out, 'register-recovery-1440.png') });

const me = await pp.evaluate(async () => {
  const res = await fetch('/api/v1/auth/me', { credentials: 'same-origin' });
  const json = await res.json();
  return json.ok ? json.data : null;
});
check('邀请码自动带入地区/分区', me && me.region === 'HK' && me.districtCode === 'HK-CW', JSON.stringify(me && { region: me.region, district: me.districtCode }));

/* ------------------------------ 清理测试公告与邀请码 ------------------------------ */
await ap.goto(`${BASE}/admin/announcements`, { waitUntil: 'networkidle' });
const annRow = ap.locator('table tbody tr', { hasText: stamp });
if (await annRow.count()) {
  await annRow.first().getByRole('button', { name: '删除' }).click();
  await ap.waitForTimeout(600);
}
check('清理测试公告', (await ap.locator('table tbody tr', { hasText: stamp }).count()) === 0);

await ap.goto(`${BASE}/admin/invite-codes`, { waitUntil: 'networkidle' });
const codeRow = ap.locator('table tbody tr', { hasText: inviteCode });
if (await codeRow.count()) {
  await codeRow.first().getByRole('button', { name: '删除' }).click();
  await ap.waitForTimeout(700);
}
const afterDel = await ap.evaluate(async (code) => {
  const res = await fetch('/api/v1/admin/invite-codes', { credentials: 'same-origin' });
  const json = await res.json();
  const row = (json.data || []).find((r) => r.code === code);
  return row ? { isActive: row.isActive } : null;
}, inviteCode);
check('清理测试邀请码（有学生引用时改为停用）', afterDel === null || afterDel.isActive === false, JSON.stringify(afterDel));

writeFileSync(resolve(out, 'report-flows.json'), JSON.stringify(report, null, 2), 'utf8');
const failed = report.checks.filter((c) => !c.ok);
console.log(`\n流程检查 ${report.checks.length} 项，失败 ${failed.length} 项，控制台错误 ${report.errors.length} 条`);
if (report.errors.length) console.log(report.errors.slice(0, 8).join('\n'));
await browser.close();
process.exit(failed.length > 0 ? 1 : 0);
