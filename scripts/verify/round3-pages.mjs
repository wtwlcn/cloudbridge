/**
 * 第三轮浏览器实测：知识中心 / 文章页 / 三个互动页（3D 飞机、飞行原理、驾驶舱）/ 繁体 / 移动端。
 * 使用本机 Edge（Chromium）+ playwright-core，无头运行，截图到 docs/design/screens-round3/。
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const out = resolve(repo, 'docs/design/screens-round3');
mkdirSync(out, { recursive: true });

const BASE = process.env.YQ_BASE || 'http://127.0.0.1:4180';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const report = { checks: [], errors: [], base: BASE };
const errors = report.errors;

function check(name, ok, detail = '') {
  report.checks.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 200) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + String(detail).slice(0, 120) : ''}`);
}

async function makePage(viewport) {
  const ctx = await browser.newContext({ viewport, locale: 'zh-CN' });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[console ${page.url()}] ${m.text().slice(0, 300)}`);
  });
  page.on('pageerror', (e) => errors.push(`[pageerror ${page.url()}] ${e.message.slice(0, 300)}`));
  return { ctx, page };
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: resolve(out, name), fullPage });
}

/* ------------------------------ 桌面 1440 ------------------------------ */
{
  const { ctx, page } = await makePage({ width: 1440, height: 900 });
  await page.goto(`${BASE}/zh-CN/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const homeH1 = await page.locator('h1').first().innerText();
  const entryRows = await page.locator('.knowledge-entry__row').count();
  check('首页标题', homeH1.includes('航空航天问答平台'), homeH1);
  check('首页知识入口文章数', entryRows >= 1, `rows=${entryRows}`);
  check('首页含知识中心区块', (await page.locator('#main').innerText()).includes('知识中心'));
  await shot(page, 'home-1440.png', true);

  await page.goto(`${BASE}/zh-CN/knowledge`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const hubH1 = await page.locator('h1').innerText();
  const artCount = await page.locator('.article-row').count();
  check('知识中心标题', hubH1.trim() === '知识中心', hubH1);
  check('文章目录条数', artCount === 8, `count=${artCount}`);
  check('互动入口 01-04', (await page.locator('.entries__row').count()) === 4);
  await shot(page, 'knowledge-1440.png', true);

  // 分类筛选
  await page.locator('.catalog__tab', { hasText: '航天与太空' }).click();
  await page.waitForTimeout(500);
  const filtered = await page.locator('.article-row').count();
  check('知识中心分类筛选（航天与太空）', filtered > 0 && filtered < 8, `count=${filtered}`);
  await page.locator('.catalog__tab', { hasText: '全部' }).click();
  await page.waitForTimeout(400);

  await page.goto(`${BASE}/zh-CN/knowledge/why-planes-can-fly`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const artH1 = await page.locator('h1').innerText();
  const artH2 = await page.locator('.article__body h2').count();
  const related = await page.locator('.article__related .list-row').count();
  const toc = await page.locator('.toc__link').count();
  check('文章页标题', artH1.includes('飞机为什么能飞'), artH1);
  check('文章正文小节', artH2 >= 3, `h2=${artH2}`);
  check('文章目录生成', toc === artH2, `toc=${toc}`);
  check('相关问答', related >= 1 && related <= 3, `related=${related}`);
  await shot(page, 'article-1440.png', true);

  // 3D 飞机构造
  await page.goto(`${BASE}/zh-CN/knowledge/aircraft`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const canvasInfo = await page.evaluate(() => {
    const c = document.querySelector('.legacy-host canvas');
    const host = document.querySelector('.legacy-host');
    return {
      hasCanvas: Boolean(c),
      w: c ? c.clientWidth : 0,
      h: c ? c.clientHeight : 0,
      fallback: Boolean(document.querySelector('.legacy-host .s3d-fallback')),
      textLen: host ? host.innerText.length : 0,
      hasParts: host ? host.innerText.includes('部件清单') : false,
      labels: host ? host.querySelectorAll('.s3d-label').length : 0,
    };
  });
  check('3D 页面 canvas 渲染', canvasInfo.hasCanvas && canvasInfo.w > 200 && canvasInfo.h > 200, JSON.stringify(canvasInfo));
  check('3D 页面部件清单存在', canvasInfo.hasParts);
  check('3D 页面无回退提示', !canvasInfo.fallback);
  await shot(page, 'aircraft-1440.png', true);

  // 点击一个部件看卡片
  const label = page.locator('.s3d-label').first();
  if (await label.count()) {
    await label.click({ force: true }).catch(() => {});
    await page.waitForTimeout(500);
    const cardText = await page.locator('#part-card').innerText().catch(() => '');
    check('点击部件后出现讲解卡片', cardText.length > 10, cardText.slice(0, 40));
    await shot(page, 'aircraft-part-1440.png', false);
  }

  // 飞行原理
  await page.goto(`${BASE}/zh-CN/knowledge/principles`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  const forcesInfo = await page.evaluate(() => {
    const host = document.querySelector('.legacy-host');
    return { len: host ? host.innerText.length : 0, canvases: host ? host.querySelectorAll('canvas').length : 0, htmlLen: host ? host.innerHTML.length : 0 };
  });
  check('飞行原理模块渲染', forcesInfo.len > 100 && forcesInfo.htmlLen > 1000, JSON.stringify(forcesInfo));
  await shot(page, 'principles-1440.png', true);

  // 驾驶舱
  await page.goto(`${BASE}/zh-CN/knowledge/cockpit`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  const cockpitInfo = await page.evaluate(() => {
    const host = document.querySelector('.legacy-host');
    return { len: host ? host.innerText.length : 0, htmlLen: host ? host.innerHTML.length : 0 };
  });
  check('驾驶舱模块渲染', cockpitInfo.len > 100 && cockpitInfo.htmlLen > 1000, JSON.stringify(cockpitInfo));
  await shot(page, 'cockpit-1440.png', true);

  // 繁体
  await page.goto(`${BASE}/zh-TW/knowledge`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const twH1 = await page.locator('h1').innerText();
  const twArtCount = await page.locator('.article-row').count();
  const twFirstTitle = await page.locator('.article-row__title').first().innerText();
  check('繁体知识中心标题', twH1.trim() === '知識中心', twH1);
  check('繁体文章数', twArtCount === 8, `count=${twArtCount}`);
  check('繁体文章标题', /[\u4e00-\u9fff]/.test(twFirstTitle) && twFirstTitle.includes('從'), twFirstTitle);
  await shot(page, 'knowledge-zh-TW-1440.png', true);

  await page.goto(`${BASE}/zh-TW/knowledge/why-planes-can-fly`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const twArtH1 = await page.locator('h1').innerText();
  const twBody = await page.locator('.article__body').innerText();
  check('繁体文章标题', twArtH1.includes('飛機為甚麼能飛'), twArtH1);
  check('繁体文章正文为繁体', twBody.includes('機翼') && !twBody.includes('机翼'));
  await shot(page, 'article-zh-TW-1440.png', true);

  await page.goto(`${BASE}/zh-TW/knowledge/aircraft`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const twLegacy = await page.evaluate(() => {
    const host = document.querySelector('.legacy-host');
    const text = host ? host.innerText : '';
    return {
      hasCanvas: Boolean(host && host.querySelector('canvas')),
      hasSimp: /飞机|部件清单|机翼|机身/.test(text),
      hasTrad: /飛機|部件清單|機翼|機身/.test(text),
      note: document.body.innerText.includes('系統自動轉換為繁體'),
      sample: text.slice(0, 120),
    };
  });
  check('繁体 3D 页面渲染', twLegacy.hasCanvas, JSON.stringify({ hasCanvas: twLegacy.hasCanvas }));
  check('繁体 3D 页面文案已转繁体', twLegacy.hasTrad && !twLegacy.hasSimp, `simp=${twLegacy.hasSimp} trad=${twLegacy.hasTrad}`);
  check('繁体 3D 页面自动转换提示', twLegacy.note);
  await shot(page, 'aircraft-zh-TW-1440.png', true);

  await ctx.close();
}

/* ------------------------------ 移动 390 ------------------------------ */
{
  const { ctx, page } = await makePage({ width: 390, height: 844 });
  for (const [name, url] of [
    ['home-390.png', '/zh-CN/'],
    ['knowledge-390.png', '/zh-CN/knowledge'],
    ['article-390.png', '/zh-CN/knowledge/why-planes-can-fly'],
    ['aircraft-390.png', '/zh-CN/knowledge/aircraft'],
    ['principles-390.png', '/zh-CN/knowledge/principles'],
    ['cockpit-390.png', '/zh-CN/knowledge/cockpit'],
  ]) {
    await page.goto(`${BASE}${url}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(url.includes('aircraft') ? 2500 : 600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`390 无横向滚动 ${url}`, overflow <= 1, `overflow=${overflow}`);
    await shot(page, name, name === 'knowledge-390.png' ? true : false);
  }
  await ctx.close();
}

writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
const failed = report.checks.filter((c) => !c.ok);
console.log(`\n检查 ${report.checks.length} 项，失败 ${failed.length} 项，控制台错误 ${errors.length} 条`);
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
await browser.close();
process.exit(failed.length > 0 ? 1 : 0);
