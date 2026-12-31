import { resolve } from 'node:path';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { DISTRICTS, SETTING_DEFAULTS, SETTING_KEYS } from '@yunqiao/shared';
import { hashPassword } from '../src/common/crypto';
import { toTraditional } from '../src/common/opencc';
import { SEED_ARTICLES } from './seed-content/articles';
import { SEED_QUESTIONS } from './seed-content/questions';

config({ path: resolve(process.cwd(), '../../.env') });
config({ path: resolve(process.cwd(), '.env'), override: false });

const prisma = new PrismaClient();

/**
 * 初始敏感词：只作后台高亮提示，不自动拒绝（规划 §8.6）。
 * 词库需要团队按实际情况补充，这里只放隐私与广告两类的高频形态。
 */
const SENSITIVE_WORDS: { word: string; category: string }[] = [
  { word: '电话', category: 'privacy' },
  { word: '手机号', category: 'privacy' },
  { word: '微信', category: 'privacy' },
  { word: 'QQ', category: 'privacy' },
  { word: 'whatsapp', category: 'privacy' },
  { word: '身份证', category: 'privacy' },
  { word: '住址', category: 'privacy' },
  { word: '加我', category: 'ads' },
  { word: '免费领取', category: 'ads' },
  { word: '代写', category: 'ads' },
  { word: '刷单', category: 'ads' },
  { word: '傻逼', category: 'abuse' },
  { word: '蠢货', category: 'abuse' },
  { word: '废物', category: 'abuse' },
];

async function seedDistricts(): Promise<void> {
  for (const d of DISTRICTS) {
    await prisma.district.upsert({
      where: { code: d.code },
      create: {
        code: d.code,
        region: d.region,
        nameZhCn: d.nameZhCn,
        nameZhTw: d.nameZhTw,
        nameEn: d.nameEn,
        sortOrder: d.sortOrder,
      },
      update: {
        region: d.region,
        nameZhCn: d.nameZhCn,
        nameZhTw: d.nameZhTw,
        nameEn: d.nameEn,
        sortOrder: d.sortOrder,
      },
    });
  }
}

async function seedSettings(): Promise<void> {
  for (const key of SETTING_KEYS) {
    const value = SETTING_DEFAULTS[key];
    await prisma.setting.upsert({
      where: { key },
      create: { key, value: value as never },
      update: {},
    });
  }
}

async function seedAdmin(): Promise<void> {
  const username = process.env.ADMIN_INIT_USERNAME;
  const password = process.env.ADMIN_INIT_PASSWORD;
  const displayName = process.env.ADMIN_INIT_DISPLAY_NAME ?? '云桥管理员';

  if (!username || !password || password === 'CHANGE_ME') {
    throw new Error(
      '请在根目录 .env 中设置 ADMIN_INIT_USERNAME 与 ADMIN_INIT_PASSWORD（不能是 CHANGE_ME）后再执行种子',
    );
  }

  const existing = await prisma.adminUser.findUnique({ where: { username } });
  if (existing) {
    console.log(`管理员 ${username} 已存在，跳过创建（如需重置密码请在后台或数据库操作）`);
    return;
  }

  await prisma.adminUser.create({
    data: {
      username,
      passwordHash: await hashPassword(password),
      displayName,
      role: 'SUPERADMIN',
    },
  });
  console.log(`已创建超级管理员：${username}`);
}

async function seedSensitiveWords(): Promise<void> {
  for (const item of SENSITIVE_WORDS) {
    await prisma.sensitiveWord.upsert({
      where: { word: item.word },
      create: { word: item.word, category: item.category, enabled: true },
      update: { category: item.category },
    });
  }
}

/** 首批 8 篇双语文章：按 slug 幂等，已存在的不覆盖（后台可能已人工修改）。 */
async function seedArticles(): Promise<void> {
  const now = Date.now();
  let created = 0;
  for (const [i, article] of SEED_ARTICLES.entries()) {
    const existing = await prisma.knowledgeArticle.findUnique({
      where: { slug: article.slug },
      select: { id: true },
    });
    if (existing) continue;
    const publishedAt = new Date(now - (SEED_ARTICLES.length - i) * 2 * 86_400_000);
    await prisma.knowledgeArticle.create({
      data: {
        slug: article.slug,
        category: article.category,
        titleZhCn: article.titleZhCn,
        titleZhTw: article.titleZhTw,
        excerptZhCn: article.excerptZhCn,
        excerptZhTw: article.excerptZhTw,
        contentZhCn: article.contentZhCn,
        contentZhTw: article.contentZhTw,
        status: 'PUBLISHED',
        sortOrder: article.sortOrder,
        publishedAt,
      },
    });
    created += 1;
  }
  console.log(`知识文章：新增 ${created} 篇，跳过 ${SEED_ARTICLES.length - created} 篇`);
}

/** 30 条种子问答：仅在没有任何 isSeed 提问时写入，避免重复灌入。 */
async function seedQuestions(): Promise<void> {
  const admin = await prisma.adminUser.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!admin) {
    throw new Error('没有管理员账号，无法挂载种子问答的导师回答；请先完成管理员初始化');
  }

  const now = Date.now();
  let created = 0;
  let skipped = 0;
  for (const [i, q] of SEED_QUESTIONS.entries()) {
    // 按标题逐条幂等：后续新增种子（例如广东大湾区城市）也能补灌而不重复旧数据。
    const existing = await prisma.question.findFirst({
      where: { isSeed: true, title: q.title },
      select: { id: true },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    const createdAt = new Date(now - (SEED_QUESTIONS.length - i) * 86_400_000 - ((i * 37) % 12) * 3_600_000);
    const publishedAt = new Date(createdAt.getTime() + 2 * 3_600_000);
    const answeredAt = new Date(createdAt.getTime() + 6 * 3_600_000 + (i % 5) * 3_600_000);
    await prisma.question.create({
      data: {
        region: q.region,
        districtCode: q.districtCode,
        nickname: q.nickname,
        title: q.title,
        content: q.content,
        titleHk: toTraditional(q.title),
        contentHk: toTraditional(q.content),
        sourceLocale: 'ZH_CN',
        topic: q.topic,
        status: 'ANSWERED',
        isSeed: true,
        answerCount: 1,
        createdAt,
        publishedAt,
        answers: {
          create: {
            authorId: admin.id,
            authorName: i % 2 === 0 ? '北航学长' : '北航学姐',
            content: q.answer,
            contentHk: toTraditional(q.answer),
            isOfficial: true,
            createdAt: answeredAt,
          },
        },
      },
    });
    created += 1;
  }
  console.log(`种子问答：新增 ${created} 条，跳过 ${skipped} 条（含回答）`);
}

async function main(): Promise<void> {
  await seedDistricts();
  await seedSettings();
  await seedSensitiveWords();
  await seedAdmin();
  await seedArticles();
  await seedQuestions();
  console.log(`种子完成：分区 ${DISTRICTS.length} 个、设置 ${SETTING_KEYS.length} 项、敏感词 ${SENSITIVE_WORDS.length} 条`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
