<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { AdminQuestionListItemDto, RegionCode } from '@yunqiao/shared';
import { REGIONS } from '@yunqiao/shared';
import { adminQuestions } from '@/api';
import { districtName } from '@/utils/district';

function regionLabel(region: RegionCode): string {
  return REGIONS.find((r) => r.code === region)?.nameZhCn ?? region;
}

const router = useRouter();

const items = ref<AdminQuestionListItemDto[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(true);
const failed = ref(false);

const filters = reactive({
  status: 'PENDING',
  region: '',
  topic: '',
  q: '',
});

const tabs = [
  { key: 'PENDING', label: '待审核' },
  { key: 'PUBLISHED', label: '待回答' },
  { key: 'ANSWERED', label: '已回答' },
  { key: 'REJECTED', label: '已驳回' },
  { key: 'CLOSED', label: '已关闭' },
  { key: 'ALL', label: '全部' },
];

const STATUS_TEXT: Record<string, string> = {
  PENDING: '待审核',
  PUBLISHED: '待回答',
  ANSWERED: '已回答',
  REJECTED: '已驳回',
  CLOSED: '已关闭',
};

const TOPIC_TEXT: Record<string, string> = {
  AIRCRAFT: '飞机与结构',
  PRINCIPLES: '飞行原理',
  SPACE: '航天与太空',
  CAREER: '升学与职业',
  OTHER: '其他',
};

const totalPages = ref(1);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const res = await adminQuestions({
      status: filters.status,
      region: filters.region || undefined,
      topic: filters.topic || undefined,
      q: filters.q.trim() || undefined,
      page: page.value,
      pageSize,
    });
    items.value = res.data.items;
    total.value = res.meta?.total ?? res.data.items.length;
    totalPages.value = Math.max(1, Math.ceil(total.value / pageSize));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => [filters.status, filters.region, filters.topic, page.value], load);
watch(() => filters.status, () => {
  page.value = 1;
});
watch(() => [filters.region, filters.topic], () => {
  page.value = 1;
});

function submitSearch() {
  page.value = 1;
  void load();
}

function openDetail(id: string) {
  void router.push(`/admin/questions/${id}`);
}
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>问题审核</h1>
      <button type="button" class="btn btn--secondary btn--sm" @click="load">刷新</button>
    </div>

    <div class="admin-tabs" role="group" aria-label="按状态筛选">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="choice"
        :aria-pressed="filters.status === tab.key"
        @click="filters.status = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>

    <form class="admin-row admin-panel" style="padding: 12px" @submit.prevent="submitSearch">
      <select v-model="filters.region" class="select" style="width: 140px" aria-label="地区">
        <option value="">全部地区</option>
        <option value="HK">香港</option>
        <option value="MO">澳门</option>
      </select>
      <select v-model="filters.topic" class="select" style="width: 160px" aria-label="话题">
        <option value="">全部话题</option>
        <option v-for="(label, key) in TOPIC_TEXT" :key="key" :value="key">{{ label }}</option>
      </select>
      <input v-model="filters.q" class="input" style="width: 220px" type="search" placeholder="搜标题或正文" aria-label="关键词" />
      <button type="submit" class="btn btn--secondary btn--sm">搜索</button>
    </form>

    <div class="admin-panel" style="padding: 0">
      <p v-if="failed" class="form-error-summary" style="margin: 16px">载入失败，请稍后重试。</p>
      <p v-else-if="loading" class="admin-hint" style="padding: 16px">载入中…</p>
      <p v-else-if="items.length === 0" class="admin-hint" style="padding: 16px">当前筛选下没有记录。</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">状态</th>
              <th scope="col">标题</th>
              <th scope="col">地区 / 分区</th>
              <th scope="col">话题</th>
              <th scope="col">提问账号</th>
              <th scope="col">提交时间</th>
              <th scope="col" class="num">回答</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in items"
              :key="item.id"
              style="cursor: pointer"
              tabindex="0"
              @click="openDetail(item.id)"
              @keydown.enter="openDetail(item.id)"
            >
              <td><span class="stamp">{{ STATUS_TEXT[item.status] ?? item.status }}</span></td>
              <td>{{ item.title }}</td>
              <td>{{ regionLabel(item.region) }} · {{ districtName(item.districtCode, 'zh-CN') }}</td>
              <td>{{ TOPIC_TEXT[item.topic] ?? item.topic }}</td>
              <td>{{ item.username ?? '—' }}</td>
              <td class="mono">{{ new Date(item.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}</td>
              <td class="num">{{ item.answerCount }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="totalPages > 1" class="admin-row" style="justify-content: center">
      <button type="button" class="btn btn--secondary btn--sm" :disabled="page <= 1" @click="page -= 1">上一页</button>
      <span class="mono small">{{ page }} / {{ totalPages }}（共 {{ total }} 条）</span>
      <button type="button" class="btn btn--secondary btn--sm" :disabled="page >= totalPages" @click="page += 1">下一页</button>
    </div>
  </div>
</template>
