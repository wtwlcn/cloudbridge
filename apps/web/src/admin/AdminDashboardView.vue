<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { AdminStatsDto } from '@yunqiao/shared';
import { adminStats } from '@/api';

const stats = ref<AdminStatsDto | null>(null);
const loading = ref(true);
const failed = ref(false);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    stats.value = await adminStats();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const trendPath = computed(() => {
  const points = stats.value?.trend ?? [];
  if (points.length === 0) return { line: '', area: '' };
  const max = Math.max(1, ...points.map((p) => p.questions));
  const w = 600;
  const h = 140;
  const step = points.length > 1 ? w / (points.length - 1) : w;
  const coords = points.map((p, i) => {
    const x = i * step;
    const y = h - (p.questions / max) * (h - 10) - 5;
    return [x, y] as const;
  });
  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  return { line, area };
});

const maxTopic = computed(() => {
  const byTopic = stats.value?.byTopic;
  if (!byTopic) return 1;
  return Math.max(1, ...Object.values(byTopic));
});

const TOPIC_LABELS: Record<string, string> = {
  AIRCRAFT: '飞机与结构',
  PRINCIPLES: '飞行原理',
  SPACE: '航天与太空',
  CAREER: '升学与职业',
  OTHER: '其他',
};

const ACTION_LABELS: Record<string, string> = {
  'question.submit': '提交问题',
  'question.approve': '通过问题',
  'question.reject': '驳回问题',
  'question.edit': '编辑问题',
  'question.close': '关闭问题',
  'question.reopen': '重开问题',
  'question.delete': '删除问题',
  'answer.create': '发布回答',
  'answer.edit': '编辑回答',
  'answer.delete': '删除回答',
  'auth.register': '学生注册',
  'auth.login': '学生登录',
  'admin.login': '后台登录',
  'settings.update': '修改设置',
  'user.status.change': '调整账号状态',
  'user.password.reset': '重置学生密码',
  'user.delete': '注销学生账号',
  'sensitive.word.upsert': '维护敏感词',
  'sensitive.word.delete': '删除敏感词',
  'admin.create': '新建管理员',
};
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>仪表盘</h1>
      <div class="admin-row">
        <RouterLink to="/admin/questions" class="btn btn--primary btn--sm">去审核</RouterLink>
        <button type="button" class="btn btn--secondary btn--sm" @click="load">刷新</button>
      </div>
    </div>

    <p v-if="failed" class="form-error-summary">数据载入失败，请稍后重试。</p>

    <template v-if="stats">
      <div class="admin-kpis">
        <div class="admin-kpi">
          <div class="admin-kpi__num">{{ stats.pending }}</div>
          <div class="admin-kpi__label">待审核</div>
        </div>
        <div class="admin-kpi">
          <div class="admin-kpi__num">{{ stats.publishedWaiting }}</div>
          <div class="admin-kpi__label">已发布待回答</div>
        </div>
        <div class="admin-kpi">
          <div class="admin-kpi__num">{{ stats.answered }}</div>
          <div class="admin-kpi__label">已回答</div>
        </div>
        <div class="admin-kpi">
          <div class="admin-kpi__num">{{ stats.totalQuestions }}</div>
          <div class="admin-kpi__label">累计问题（含未公开）</div>
        </div>
        <div class="admin-kpi">
          <div class="admin-kpi__num">{{ stats.studentCount }}</div>
          <div class="admin-kpi__label">注册学生</div>
        </div>
      </div>

      <section class="admin-panel">
        <h2>近 30 天提问趋势（按香港时间）</h2>
        <svg viewBox="0 0 600 140" class="admin-trend" role="img" aria-label="近 30 天每日公开提问数折线图">
          <line x1="0" y1="139" x2="600" y2="139" stroke="var(--c-line)" stroke-width="1" />
          <path :d="trendPath.area" fill="var(--c-teal-soft)" />
          <path :d="trendPath.line" fill="none" stroke="var(--c-teal)" stroke-width="2" />
        </svg>
        <p class="admin-hint">
          区间合计 {{ stats.trend.reduce((sum, p) => sum + p.questions, 0) }} 条公开提问，
          {{ stats.trend.reduce((sum, p) => sum + p.answers, 0) }} 条回答。
        </p>
      </section>

      <div class="admin-detail-grid">
        <section class="admin-panel">
          <h2>话题分布（公开问题）</h2>
          <div class="admin-bars">
            <div v-for="(value, key) in stats.byTopic" :key="key" class="admin-bar">
              <span class="admin-bar__label">{{ TOPIC_LABELS[key] ?? key }}</span>
              <span class="admin-bar__track">
                <span class="admin-bar__fill" :style="{ width: `${(value / maxTopic) * 100}%` }" />
              </span>
              <span class="admin-bar__num mono">{{ value }}</span>
            </div>
          </div>
          <h2 style="margin-top: 20px">地区分布（公开问题）</h2>
          <p class="admin-hint">香港 {{ stats.byRegion.HK }} 条 · 澳门 {{ stats.byRegion.MO }} 条 · 广东 {{ stats.byRegion.GD }} 条</p>
        </section>

        <section class="admin-panel">
          <h2>最近 10 条操作</h2>
          <ul class="admin-audit">
            <li v-for="log in stats.recent" :key="log.id">
              <span class="mono">{{ new Date(log.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}</span>
              <span>{{ log.actorName ?? '系统' }} · {{ ACTION_LABELS[log.action] ?? log.action }}</span>
            </li>
            <li v-if="stats.recent.length === 0" class="admin-hint">暂无记录</li>
          </ul>
        </section>
      </div>
    </template>
    <p v-else-if="loading" class="admin-hint">载入中…</p>
  </div>
</template>

<style scoped>
.admin-trend {
  width: 100%;
  height: auto;
  display: block;
  margin-bottom: 8px;
}

.admin-bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.admin-bar {
  display: grid;
  grid-template-columns: 100px 1fr 40px;
  align-items: center;
  gap: 10px;
  font-size: 14px;
}

.admin-bar__track {
  height: 10px;
  background: var(--c-line);
  border-radius: 2px;
  overflow: hidden;
}

.admin-bar__fill {
  display: block;
  height: 100%;
  background: var(--c-teal);
}

.admin-bar__num {
  text-align: right;
}

.admin-audit {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}

.admin-audit li {
  display: flex;
  flex-direction: column;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--c-line);
}

.admin-audit .mono {
  color: var(--c-muted);
}
</style>
