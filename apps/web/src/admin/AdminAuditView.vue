<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import type { AuditLogDto } from '@yunqiao/shared';
import { adminAuditLogs } from '@/api';

const items = ref<AuditLogDto[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const action = ref('');
const loading = ref(true);
const failed = ref(false);
const totalPages = ref(1);

const ACTIONS = [
  'question.submit',
  'question.approve',
  'question.reject',
  'question.edit',
  'question.close',
  'question.reopen',
  'question.delete',
  'answer.create',
  'answer.edit',
  'answer.delete',
  'auth.register',
  'auth.login',
  'auth.account.delete',
  'admin.login',
  'user.status.change',
  'user.password.reset',
  'user.delete',
  'settings.update',
  'sensitive.word.upsert',
  'sensitive.word.delete',
  'admin.create',
  'article.create',
  'article.edit',
  'article.delete',
  'announcement.create',
  'announcement.edit',
  'announcement.delete',
  'invite.code.create',
  'invite.code.edit',
  'invite.code.delete',
  'invite.code.deactivate',
];

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const res = await adminAuditLogs({ action: action.value || undefined, page: page.value, pageSize });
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
watch(() => [action.value, page.value], load);
watch(action, () => {
  page.value = 1;
});
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>审计日志</h1>
      <div class="admin-row">
        <select v-model="action" class="select" style="width: 190px" aria-label="动作筛选">
          <option value="">全部动作</option>
          <option v-for="a in ACTIONS" :key="a" :value="a">{{ a }}</option>
        </select>
        <button type="button" class="btn btn--secondary btn--sm" @click="load">刷新</button>
      </div>
    </div>

    <div class="admin-panel" style="padding: 0">
      <p v-if="failed" class="form-error-summary" style="margin: 16px">载入失败</p>
      <p v-else-if="loading" class="admin-hint" style="padding: 16px">载入中…</p>
      <p v-else-if="items.length === 0" class="admin-hint" style="padding: 16px">暂无日志。</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">时间</th>
              <th scope="col">操作者</th>
              <th scope="col">动作</th>
              <th scope="col">对象</th>
              <th scope="col">详情</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in items" :key="log.id">
              <td class="mono small">{{ new Date(log.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}</td>
              <td>{{ log.actorName ?? '系统' }}（{{ log.actorType }}）</td>
              <td>{{ log.action }}</td>
              <td class="mono small">{{ log.targetType }}{{ log.targetId ? ` ${log.targetId.slice(0, 10)}…` : '' }}</td>
              <td class="small">{{ log.detail ? JSON.stringify(log.detail) : '' }}</td>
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
