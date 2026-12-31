/**
 * 全流程浏览器 E2E（Edge 无头 + playwright-core）：
 * 注册 → 提问 → 后台通过 → 回答 → 前台/繁体/地图 → 第二学生被驳回 → 守卫/404/退出/筛选/移动端 → 清理。
 * 运行前确保：MySQL、API(3000)、Vite(4180) 已启动，种子已执行。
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

const stamp = Date.now().toString(36);
const studentA = { username: `e2e_a_${stamp}`, nickname: '全流程同学', password: 'test1234' };
const studentB = { username: `e2e_b_${stamp}`, nickname: '驳回测试同学', password: 'test1234' };
const questionTitle = `云桥全流程测试${stamp}飞机为什么能飞`;
const questionContent = '这是一道用于端到端验证的问题：飞机那么重，为什么还能飞起来？请导师们解答。';
const answerText = `先给结论：机翼在空气中前进时产生升力。\n\n打个比方：手掌微微倾斜伸出车窗，能感到空气把它往上托。\n\n这是自动化测试回答 ${stamp}。`;
const rejectTitle = `测试驳回问题${stamp}请忽略`;
const rejectContent = '这是一个故意写得不相关的内容，用于验证后台驳回与学生端查看驳回原因的流程。';

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const report = { checks: [], errors: [], stamp };
function check(name, ok, detail = '') {
  report.checks.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 220) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + String(detail).slice(0, 130) : ''}`);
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

async function register(page, who) {
  await page.goto(`${BASE}/zh-CN/register`, { waitUntil: 'networkidle' });
  await page.fill('#reg-username', who.username);
  await page.fill('#reg-nickname', who.nickname);
  await page.fill('#reg-password', who.password);
  await page.fill('#reg-confirm', who.password);
  await page.locator('form input[type=checkbox]').check();
  await page.waitForTimeout(3200); // 提交耗时校验 ≥3000ms
  await page.click('form button[type=submit]');
  await page.waitForSelector('.recovery-code', { timeout: 15000 });
  const code = (await page.locator('.recovery-code').innerText()).trim();
  await page.getByRole('button', { name: /我已抄好/ }).click();
  await page.waitForTimeout(800);
  return code;
}

async function askQuestion(page, { regionText, districtText, topicText, title, content }) {
  await page.goto(`${BASE}/zh-CN/ask`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.dp .choice', { timeout: 10000 });
  await page.locator('.dp .choice', { hasText: regionText }).first().click();
  await page.locator('.dp .choice', { hasText: districtText }).first().click();
  await page.locator('.ask-fieldset .choice', { hasText: topicText }).first().click();
  await page.fill('#ask-title', title);
  await page.fill('#ask-content', content);
  await page.locator('main form input[type=checkbox]').first().check();
  await page.waitForTimeout(3200); // elapsedMs ≥ 3000
  await page.click('main form button[type=submit]');
  await page.waitForFunction(() => document.body.innerText.includes('问题已收到'), null, { timeout: 15000 });
}

async function adminApi(page, method, path, body) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const token = decodeURIComponent(
        document.cookie.split('; ').find((c) => c.startsWith('yq_admin_csrf='))?.split('=')[1] ?? '',
      );
      const res = await fetch(`/api/v1${path}`, {
        method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: res.status, json: await res.json().catch(() => null) };
    },
    { method, path, body },
  );
}

const cleanupIds = [];

/* ============================== 1. 学生 A：守卫 → 注册 → 提问 ============================== */
const a = await newPage();
const ap = a.page;

await ap.goto(`${BASE}/zh-CN/ask`, { waitUntil: 'networkidle' });
await ap.waitForTimeout(500);
const askGuestText = await ap.locator('#main').innerText();
check(
  '未登录访问 /ask 显示登录引导（不强制跳转）',
  ap.url().endsWith('/zh-CN/ask') && askGuestText.includes('登录后提问') && askGuestText.includes('登录'),
  ap.url(),
);

const recoveryA = await register(ap, studentA);
check('学生 A 注册成功并展示恢复码', recoveryA.length >= 8, `len=${recoveryA.length}`);
await ap.screenshot({ path: resolve(out, 'e2e-home-after-register.png') });

// 已注册后访问 /ask 应可直接进入（注册后已登录）
await askQuestion(ap, {
  regionText: '香港',
  districtText: '葵青区',
  topicText: '飞行原理',
  title: questionTitle,
  content: questionContent,
});
check('学生 A 提交提问成功', true, questionTitle);
await ap.screenshot({ path: resolve(out, 'e2e-ask-success.png') });

await ap.locator('main a', { hasText: '我的提问' }).first().click();
await ap.waitForURL('**/zh-CN/my-questions', { timeout: 10000 });
await ap.waitForTimeout(700);
const myPendingText = await ap.locator('#main').innerText();
check('我的提问显示待审核问题', myPendingText.includes(questionTitle) && myPendingText.includes('待审核'));
await ap.screenshot({ path: resolve(out, 'e2e-my-questions-pending.png'), fullPage: true });

/* ============================== 2. 后台：登录 → 通过 → 回答 ============================== */
const adm = await newPage();
const mp = adm.page;
await mp.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle' });
await mp.fill('#admin-username', env.ADMIN_INIT_USERNAME);
await mp.fill('#admin-password', env.ADMIN_INIT_PASSWORD);
await mp.click('button[type=submit]');
await mp.waitForURL('**/admin', { timeout: 15000 });
check('管理员登录进入后台', mp.url().endsWith('/admin'));

const pendingList = await adminApi(mp, 'GET', `/admin/questions?status=PENDING&q=${encodeURIComponent(stamp)}&pageSize=20`);
const pendingItem = pendingList.json?.data?.items?.find((x) => x.title === questionTitle);
check('后台待审核列表包含该问题', Boolean(pendingItem), `status=${pendingList.status}`);
const qAId = pendingItem?.id;
if (qAId) cleanupIds.push(qAId);

if (qAId) {
  await mp.goto(`${BASE}/admin/questions/${qAId}`, { waitUntil: 'networkidle' });
  await mp.waitForSelector('button:has-text("通过审核")', { timeout: 10000 });
  await mp.getByRole('button', { name: '通过审核' }).click();
  await mp.waitForTimeout(1200);
  await mp.goto(`${BASE}/admin/questions/${qAId}`, { waitUntil: 'networkidle' });
  await mp.waitForSelector('#ans-content', { timeout: 10000 });
  await mp.fill('#ans-content', answerText);
  await mp.getByRole('button', { name: '发布回答' }).click();
  await mp.waitForTimeout(1500);
  await mp.goto(`${BASE}/admin/questions/${qAId}`, { waitUntil: 'networkidle' });
  await mp.waitForTimeout(600);
  const detailText = await mp.locator('.admin-content').innerText();
  check('后台通过并发布回答', detailText.includes('ANSWERED') || detailText.includes('已回答'), detailText.slice(0, 60));
  await mp.screenshot({ path: resolve(out, 'e2e-admin-answered.png'), fullPage: true });
}

/* ============================== 3. 公开站：列表 → 详情 → 繁体 → 地图 ============================== */
const guest = await newPage();
const gp = guest.page;
await gp.goto(`${BASE}/zh-CN/qa?q=${encodeURIComponent(stamp)}`, { waitUntil: 'networkidle' });
await gp.waitForTimeout(800);
const listText = await gp.locator('#main').innerText();
check('问答广场搜索到已回答问题', listText.includes(questionTitle) && listText.includes('已回答'));
await gp.locator('.list-row', { hasText: questionTitle }).first().click();
await gp.waitForURL('**/zh-CN/qa/**', { timeout: 10000 });
await gp.waitForTimeout(700);
const detailCn = await gp.locator('#main').innerText();
check('问题详情含问题正文与官方回答', detailCn.includes('飞机那么重') && detailCn.includes('机翼在空气中前进时产生升力'), '');
check('详情页状态为已回答', detailCn.includes('已回答'));
await gp.screenshot({ path: resolve(out, 'e2e-question-detail-1440.png'), fullPage: true });

const qUrl = gp.url();
const qTwUrl = qUrl.replace('/zh-CN/', '/zh-TW/');
await gp.goto(qTwUrl, { waitUntil: 'networkidle' });
await gp.waitForTimeout(700);
const detailTw = await gp.locator('#main').innerText();
check('繁体详情显示自动转换说明', detailTw.includes('系統自動轉換為繁體'), '');
check('繁体详情已转换标题', detailTw.includes('飛機為什麼能飛') || detailTw.includes('全流程測試'), detailTw.slice(0, 60));
await gp.screenshot({ path: resolve(out, 'e2e-question-detail-zh-TW.png'), fullPage: true });

await gp.goto(`${BASE}/zh-CN/map?district=HK-KI`, { waitUntil: 'networkidle' });
await gp.waitForTimeout(1800);
const mapText = await gp.locator('#main').innerText();
check('地图选中葵青区并列出新问题', mapText.includes('葵青区') && mapText.includes(questionTitle));
const statsAfter = await gp.evaluate(async () => {
  const r = await fetch('/api/v1/stats/overview');
  return (await r.json()).data;
});
check('统计含新问题（HK 总数 ≥ 21）', statsAfter.total >= 32 && (statsAfter.districts['HK-KI'] ?? 0) >= 1, `total=${statsAfter.total} KI=${statsAfter.districts['HK-KI']}`);

await gp.goto(`${BASE}/zh-CN/map?district=GD-GZ`, { waitUntil: 'networkidle' });
await gp.waitForTimeout(1800);
const gdMapText = await gp.locator('#main').innerText();
const gdCanvases = await gp.locator('.map-canvas canvas').count();
check(
  '地图页含香港/澳门/广东三张地图与大湾区标注',
  gdCanvases === 3 && gdMapText.includes('粤港澳大湾区内地九市') && gdMapText.includes('广州市'),
  `canvases=${gdCanvases}`,
);
check('广东分区可筛选并列出本地问题', gdMapText.includes('空间站') || gdMapText.includes('广州'), '');
check('统计返回广东维度', statsAfter.byRegion && statsAfter.byRegion.GD >= 9 && statsAfter.mapDistrictTotal === 47, JSON.stringify(statsAfter.byRegion));
await gp.screenshot({ path: resolve(out, 'e2e-map-gd-selected.png'), fullPage: true });

/* 学生 A：我的提问已变为已回答 */
await ap.goto(`${BASE}/zh-CN/my-questions`, { waitUntil: 'networkidle' });
await ap.waitForTimeout(700);
const myAfter = await ap.locator('#main').innerText();
check('学生端我的提问更新为已回答', myAfter.includes(questionTitle) && (myAfter.includes('已回答') || myAfter.includes('已发布')));

/* ============================== 4. 学生 B：注册 → 提问 → 被驳回 ============================== */
const b = await newPage();
const bp = b.page;
await bp.goto(`${BASE}/zh-CN/register`, { waitUntil: 'networkidle' });
await bp.fill('#reg-username', studentB.username);
await bp.fill('#reg-nickname', studentB.nickname);
await bp.fill('#reg-password', studentB.password);
await bp.fill('#reg-confirm', studentB.password);
await bp.locator('form input[type=checkbox]').check();
await bp.waitForTimeout(3200);
await bp.click('form button[type=submit]');
await bp.waitForSelector('.recovery-code', { timeout: 15000 });
await bp.getByRole('button', { name: /我已抄好/ }).click();
await bp.waitForTimeout(700);
check('学生 B 注册成功', true, studentB.username);

await askQuestion(bp, {
  regionText: '澳门',
  districtText: '嘉模堂区',
  topicText: '其他',
  title: rejectTitle,
  content: rejectContent,
});
check('学生 B 提交第二个待审问题', true);

const pendingListB = await adminApi(mp, 'GET', `/admin/questions?status=PENDING&q=${encodeURIComponent(stamp)}&pageSize=20`);
const pendingB = pendingListB.json?.data?.items?.find((x) => x.title === rejectTitle);
const qBId = pendingB?.id;
if (qBId) cleanupIds.push(qBId);

if (qBId) {
  await mp.goto(`${BASE}/admin/questions/${qBId}`, { waitUntil: 'networkidle' });
  await mp.waitForSelector('#reject-preset', { timeout: 10000 });
  await mp.selectOption('#reject-preset', { index: 0 });
  await mp.locator('textarea[placeholder*="补充说明"]').fill('与航空航天无关，自动化测试');
  await mp.getByRole('button', { name: '驳回问题' }).click();
  await mp.waitForTimeout(1200);
  const rejRes = await adminApi(mp, 'GET', `/admin/questions/${qBId}`);
  check('后台驳回成功', rejRes.json?.data?.status === 'REJECTED', `status=${rejRes.json?.data?.status}`);
}

await bp.goto(`${BASE}/zh-CN/my-questions`, { waitUntil: 'networkidle' });
await bp.waitForTimeout(700);
const myB = await bp.locator('#main').innerText();
check('学生 B 看到已驳回与原因', myB.includes(rejectTitle) && myB.includes('已驳回') && myB.includes('驳回'), myB.slice(0, 100));
await bp.screenshot({ path: resolve(out, 'e2e-my-questions-rejected.png'), fullPage: true });

/* ============================== 5. 常见边界 ============================== */
const edge = await newPage();
const ep = edge.page;

await ep.goto(`${BASE}/zh-CN/definitely-not-a-page-${stamp}`, { waitUntil: 'networkidle' });
await ep.waitForTimeout(400);
const nf = await ep.locator('#main').innerText();
check('未知路径显示 404 页面', nf.includes('飞走了'));

await ep.goto(`${BASE}/admin/questions`, { waitUntil: 'networkidle' });
await ep.waitForTimeout(600);
check('未登录访问后台跳转登录页', ep.url().includes('/admin/login'), ep.url());

await ep.goto(`${BASE}/zh-CN/qa?region=MO`, { waitUntil: 'networkidle' });
await ep.waitForTimeout(700);
const moRows = await ep.locator('.list-row__meta').allInnerTexts();
check('问答广场地区筛选（澳门）', moRows.length > 0 && moRows.every((t) => t.includes('澳门') || t.includes('路') || t.includes('嘉模') || t.includes('花') || t.includes('望德') || t.includes('大堂') || t.includes('风顺')), `rows=${moRows.length}`);

await ep.goto(`${BASE}/zh-CN/qa?status=ANSWERED&topic=SPACE`, { waitUntil: 'networkidle' });
await ep.waitForTimeout(700);
const spaceRows = await ep.locator('.list-row').count();
check('问答广场状态+话题组合筛选', spaceRows > 0, `rows=${spaceRows}`);

// 学生 A 退出登录
await ap.locator('.account-menu__trigger').click();
await ap.getByRole('menuitem', { name: '退出' }).click();
await ap.waitForTimeout(1000);
const headerAfterLogout = await ap.locator('header').innerText();
check('学生退出登录后顶栏恢复登录入口', headerAfterLogout.includes('登录') && !headerAfterLogout.includes(studentA.nickname));

/* ============================== 6. 移动端 390 ============================== */
const mob = await newPage({ width: 390, height: 844 });
const mobp = mob.page;
for (const [name, url] of [
  ['e2e-mobile-qa-390.png', '/zh-CN/qa'],
  ['e2e-mobile-map-390.png', '/zh-CN/map'],
  ['e2e-mobile-knowledge-390.png', '/zh-CN/knowledge'],
]) {
  await mobp.goto(`${BASE}${url}`, { waitUntil: 'networkidle' });
  await mobp.waitForTimeout(900);
  const overflow = await mobp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`390 无横向滚动 ${url}`, overflow <= 1, `overflow=${overflow}`);
  await mobp.screenshot({ path: resolve(out, name) });
}

/* ============================== 7. 清理测试问题（软删除） ============================== */
let cleaned = 0;
for (const id of cleanupIds.filter(Boolean)) {
  const res = await adminApi(mp, 'DELETE', `/admin/questions/${id}`);
  if (res.status === 200) cleaned += 1;
}
check('清理测试问题', cleaned === cleanupIds.filter(Boolean).length, `cleaned=${cleaned}/${cleanupIds.length}`);

report.accounts = {
  studentA: studentA.username,
  studentB: studentB.username,
};
writeFileSync(resolve(out, 'report-full-e2e.json'), JSON.stringify(report, null, 2), 'utf8');
const failed = report.checks.filter((c) => !c.ok);
console.log(`\n全流程检查 ${report.checks.length} 项，失败 ${failed.length} 项，控制台错误 ${report.errors.length} 条`);
if (report.errors.length) console.log(report.errors.slice(0, 10).join('\n'));
await browser.close();
process.exit(failed.length > 0 ? 1 : 0);
