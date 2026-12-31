#!/usr/bin/env node
/**
 * 核心闭环冒烟测试（需要 API 已启动 + 数据库已迁移和种子）：
 * 注册 → 提问 → 后台登录 → 通过审核 → 发布回答 → 公开详情（简/繁）→ 统计核对 → 清理测试问题。
 * 用法：node scripts/smoke-e2e.mjs [http://127.0.0.1:3000]
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.argv[2] ?? 'http://127.0.0.1:3000';

function loadEnv() {
  const env = {};
  const text = readFileSync(join(ROOT, '.env'), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i > 0) env[t.slice(0, i)] = t.slice(i + 1);
  }
  return env;
}

class Client {
  constructor() {
    this.cookies = new Map();
  }

  store(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of list) {
      const [pair] = raw.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async call(method, path, { body, csrf, locale } = {}) {
    const headers = { Accept: 'application/json' };
    if (this.cookies.size > 0) headers.Cookie = this.cookieHeader();
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf) headers['X-CSRF-Token'] = this.cookies.get(csrf) ?? '';
    if (locale) headers['Accept-Language'] = locale;

    const res = await fetch(`${BASE}/api/v1${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this.store(res);
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json };
  }
}

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!cond) process.exitCode = 1;
}

async function main() {
  const env = loadEnv();
  const stamp = Date.now().toString(36);
  const student = new Client();
  const admin = new Client();

  // 1. 注册
  await student.call('GET', '/auth/csrf');
  const reg = await student.call('POST', '/auth/register', {
    csrf: 'yq_csrf',
    body: {
      username: `smoke_${stamp}`,
      password: 'SmokeTest123',
      confirmPassword: 'SmokeTest123',
      nickname: '冒烟同学',
      region: 'HK',
      districtCode: 'HK-CW',
      agreeTerms: true,
      website: '',
    },
  });
  check('注册成功', reg.status === 201 && reg.json?.ok === true, `status=${reg.status}`);
  check('返回一次性恢复码', typeof reg.json?.data?.recoveryCode === 'string');

  const me = await student.call('GET', '/auth/me');
  check('GET /auth/me 已登录', me.status === 200 && me.json?.data?.username === `smoke_${stamp}`);

  // 2. 提问
  const ask = await student.call('POST', '/questions', {
    csrf: 'yq_csrf',
    body: {
      region: 'HK',
      districtCode: 'HK-CW',
      title: `冒烟测试问题 ${stamp} 飞机为什么能飞`,
      content: '这是一个端到端冒烟测试用的提问内容，测试完成后会被删除。',
      topic: 'PRINCIPLES',
      sourceLocale: 'ZH_CN',
      website: '',
      elapsedMs: 4200,
    },
  });
  check('提交提问 → PENDING', ask.status === 201 && ask.json?.data?.status === 'PENDING', `status=${ask.status}`);
  const questionId = ask.json?.data?.id;

  if (!questionId) {
    console.log('没有拿到问题 ID，后续步骤跳过');
    return;
  }

  // 3. 未登录不能提问
  const anon = new Client();
  const anonAsk = await anon.call('POST', '/questions', {
    body: { region: 'HK', districtCode: 'HK-CW', title: '未登录测试', content: '未登录不能提问的内容内容', topic: 'OTHER', sourceLocale: 'ZH_CN', website: '', elapsedMs: 4000 },
  });
  check('未登录提问被拒（401）', anonAsk.status === 401, `status=${anonAsk.status}`);

  // 4. 学生 Cookie 不能访问后台
  const studentToAdmin = await student.call('GET', '/admin/questions');
  check('学生 Cookie 访问后台被拒（401）', studentToAdmin.status === 401, `status=${studentToAdmin.status}`);

  // 5. 管理员登录
  await admin.call('GET', '/admin/auth/csrf');
  const adminLogin = await admin.call('POST', '/admin/auth/login', {
    csrf: 'yq_admin_csrf',
    body: { username: env.ADMIN_INIT_USERNAME ?? 'admin', password: env.ADMIN_INIT_PASSWORD },
  });
  check('管理员登录成功', adminLogin.status === 200 && adminLogin.json?.ok === true, `status=${adminLogin.status}`);

  // 6. 待审核列表与详情
  const pending = await admin.call('GET', `/admin/questions?status=PENDING&q=${encodeURIComponent(stamp)}`);
  check('后台待审核列表可见', pending.status === 200 && pending.json?.data?.items?.some((q) => q.id === questionId));

  // 7. 通过审核
  const approve = await admin.call('POST', `/admin/questions/${questionId}/approve`, { csrf: 'yq_admin_csrf', body: {} });
  check('审核通过', approve.status === 200 && approve.json?.ok === true, `status=${approve.status}`);

  const pubList = await student.call('GET', `/questions?q=${encodeURIComponent(stamp)}`);
  check('公开列表出现该问题', pubList.json?.data?.items?.some((q) => q.id === questionId));

  const statsAfterApprove = await student.call('GET', '/stats/overview');
  check('统计 total +1', statsAfterApprove.json?.data?.total >= 1, `total=${statsAfterApprove.json?.data?.total}`);
  check('统计 districts[HK-CW] 记录到该问题', (statsAfterApprove.json?.data?.districts?.['HK-CW'] ?? 0) >= 1);

  // 8. 发布回答
  const answer = await admin.call('POST', `/admin/questions/${questionId}/answers`, {
    csrf: 'yq_admin_csrf',
    body: { content: '**先说结论**：机翼上下的压力差提供升力。\n\n- 第一点\n- 第二点\n\n你可以拿一张纸吹气试试。' },
  });
  check('发布回答', answer.status === 201 && Boolean(answer.json?.data?.id), `status=${answer.status}`);

  const detailCn = await student.call('GET', `/questions/${questionId}?locale=zh-CN`);
  check('简体详情：状态 ANSWERED 且有回答', detailCn.json?.data?.status === 'ANSWERED' && detailCn.json?.data?.answers?.length === 1);
  check('回答 HTML 已清洗并渲染', String(detailCn.json?.data?.answers?.[0]?.contentHtml ?? '').includes('<strong>'));

  const detailTw = await student.call('GET', `/questions/${questionId}?locale=zh-TW`);
  check('繁体详情：自动转换稿已生成', typeof detailTw.json?.data?.title === 'string' && detailTw.json?.data?.title?.includes('飛機'), `title=${detailTw.json?.data?.title}`);
  check('繁体回答标记 isConverted', detailTw.json?.data?.answers?.[0]?.isConverted === true);

  const statsAfterAnswer = await student.call('GET', '/stats/overview');
  check('统计 answered ≥ 1', (statsAfterAnswer.json?.data?.answered ?? 0) >= 1, `answered=${statsAfterAnswer.json?.data?.answered}`);

  // 9. 配额：新账号每天 1 题，第 2 题应被拒
  const second = await student.call('POST', '/questions', {
    csrf: 'yq_csrf',
    body: {
      region: 'HK',
      districtCode: 'HK-CW',
      title: `冒烟测试第二题 ${stamp}`,
      content: '这条应当因为当日配额已满而被拒绝，长度足够十个字。',
      topic: 'OTHER',
      sourceLocale: 'ZH_CN',
      website: '',
      elapsedMs: 4200,
    },
  });
  check('新账号第 2 题触发配额限制（429 QUOTA_EXCEEDED）', second.status === 429 && second.json?.error?.code === 'QUOTA_EXCEEDED', `status=${second.status} code=${second.json?.error?.code}`);

  // 10. 清理：软删除测试问题
  const cleanup = await admin.call('DELETE', `/admin/questions/${questionId}`, { csrf: 'yq_admin_csrf' });
  check('清理：后台软删除测试问题', cleanup.status === 200 && cleanup.json?.ok === true, `status=${cleanup.status}`);

  const afterCleanup = await student.call('GET', `/questions?q=${encodeURIComponent(stamp)}`);
  check('清理后公开列表不再出现', !afterCleanup.json?.data?.items?.some((q) => q.id === questionId));

  console.log(`\n共 ${results.length} 项，通过 ${results.filter((r) => r.ok).length} 项`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
