<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import type { AdminUserDetailDto, AdminUserListItemDto } from '@yunqiao/shared';
import { adminDeleteUser, adminPatchUser, adminResetUserPassword, adminUser, adminUsers } from '@/api';
import { districtName } from '@/utils/district';
import { useAdminStore } from '@/stores/admin';

const admin = useAdminStore();

const items = ref<AdminUserListItemDto[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(true);
const failed = ref(false);

const filters = reactive({ status: 'ALL', trustLevel: 'ALL', q: '' });
const detail = ref<AdminUserDetailDto | null>(null);
const detailLoading = ref(false);
const message = ref<string | null>(null);
const errorText = ref<string | null>(null);
const actionForm = reactive({ reason: '', trustLevel: '' });
const resetCode = ref<string | null>(null);

const STATUS_TEXT: Record<string, string> = {
  ACTIVE: '正常',
  MUTED: '禁言',
  BANNED: '封禁',
  DELETED: '已注销',
};

const TRUST_TEXT: Record<string, string> = {
  NEW: '新账号（1 题/天）',
  VERIFIED: '已验证（3 题/天）',
  TRUSTED: '可信（5 题/天）',
};

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const res = await adminUsers({
      status: filters.status,
      trustLevel: filters.trustLevel,
      q: filters.q.trim() || undefined,
      page: page.value,
      pageSize,
    });
    items.value = res.data.items;
    total.value = res.meta?.total ?? res.data.items.length;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => [filters.status, filters.trustLevel, page.value], load);
watch(() => [filters.status, filters.trustLevel], () => {
  page.value = 1;
});

function search() {
  page.value = 1;
  void load();
}

const totalPages = ref(1);
watch(total, (value) => {
  totalPages.value = Math.max(1, Math.ceil(value / pageSize));
});

async function openDetail(id: string) {
  detailLoading.value = true;
  errorText.value = null;
  message.value = null;
  resetCode.value = null;
  actionForm.reason = '';
  actionForm.trustLevel = '';
  try {
    detail.value = await adminUser(id);
  } catch {
    errorText.value = '载入账号详情失败';
  } finally {
    detailLoading.value = false;
  }
}

async function doAction(kind: 'mute' | 'ban' | 'unban' | 'trust') {
  if (!detail.value) return;
  errorText.value = null;
  message.value = null;
  if (actionForm.reason.trim().length < 2) {
    errorText.value = '请填写原因（至少 2 个字）';
    return;
  }
  try {
    if (kind === 'mute') {
      await adminPatchUser(detail.value.id, { status: 'MUTED', reason: actionForm.reason.trim() });
      message.value = '已禁言';
    } else if (kind === 'ban') {
      await adminPatchUser(detail.value.id, { status: 'BANNED', reason: actionForm.reason.trim() });
      message.value = '已封禁';
    } else if (kind === 'unban') {
      await adminPatchUser(detail.value.id, { status: 'ACTIVE', reason: actionForm.reason.trim() });
      message.value = '已恢复为正常状态';
    } else {
      if (!actionForm.trustLevel) {
        errorText.value = '请选择要设置的信任等级';
        return;
      }
      await adminPatchUser(detail.value.id, { trustLevel: actionForm.trustLevel, reason: actionForm.reason.trim() });
      message.value = `信任等级已改为 ${TRUST_TEXT[actionForm.trustLevel] ?? actionForm.trustLevel}`;
    }
    await openDetail(detail.value.id);
    await load();
    message.value = '操作成功';
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '操作失败';
  }
}

async function resetPassword() {
  if (!detail.value) return;
  if (actionForm.reason.trim().length < 2) {
    errorText.value = '请填写原因（至少 2 个字）';
    return;
  }
  if (!window.confirm('确认生成一次性重置码？请线下转交给该学生。')) return;
  try {
    const res = await adminResetUserPassword(detail.value.id, actionForm.reason.trim());
    resetCode.value = res.resetCode;
    errorText.value = null;
    message.value = '已生成一次性重置码（只显示这一次）';
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '操作失败';
  }
}

async function deleteUser() {
  if (!detail.value) return;
  if (actionForm.reason.trim().length < 2) {
    errorText.value = '请填写原因（至少 2 个字）';
    return;
  }
  if (!window.confirm('确认注销并匿名化该账号？此操作不可撤销。')) return;
  try {
    await adminDeleteUser(detail.value.id, actionForm.reason.trim());
    detail.value = null;
    await load();
    message.value = '账号已注销并匿名化';
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '操作失败';
  }
}
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>学生账号</h1>
      <button type="button" class="btn btn--secondary btn--sm" @click="load">刷新</button>
    </div>

    <form class="admin-row admin-panel" style="padding: 12px" @submit.prevent="search">
      <select v-model="filters.status" class="select" style="width: 130px" aria-label="账号状态">
        <option value="ALL">全部状态</option>
        <option value="ACTIVE">正常</option>
        <option value="MUTED">禁言</option>
        <option value="BANNED">封禁</option>
      </select>
      <select v-model="filters.trustLevel" class="select" style="width: 160px" aria-label="信任等级">
        <option value="ALL">全部等级</option>
        <option value="NEW">新账号</option>
        <option value="VERIFIED">已验证</option>
        <option value="TRUSTED">可信</option>
      </select>
      <input v-model="filters.q" class="input" style="width: 200px" type="search" placeholder="搜用户名或昵称" aria-label="关键词" />
      <button type="submit" class="btn btn--secondary btn--sm">搜索</button>
    </form>

    <p v-if="message" class="notice notice--info" role="status">{{ message }}</p>
    <p v-if="errorText" class="form-error-summary" role="alert">{{ errorText }}</p>

    <div class="admin-detail-grid">
      <div class="admin-panel" style="padding: 0">
        <p v-if="failed" class="form-error-summary" style="margin: 16px">载入失败</p>
        <p v-else-if="loading" class="admin-hint" style="padding: 16px">载入中…</p>
        <p v-else-if="items.length === 0" class="admin-hint" style="padding: 16px">没有符合条件的学生账号。</p>
        <div v-else class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">用户名 / 昵称</th>
                <th scope="col">地区 / 分区</th>
                <th scope="col">等级</th>
                <th scope="col">状态</th>
                <th scope="col" class="num">提问</th>
                <th scope="col">注册时间</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="u in items"
                :key="u.id"
                style="cursor: pointer"
                tabindex="0"
                @click="openDetail(u.id)"
                @keydown.enter="openDetail(u.id)"
              >
                <td>{{ u.username }}<br /><span class="admin-hint">{{ u.nickname }}</span></td>
                <td>{{ u.region ?? '—' }}{{ u.districtCode ? ' · ' + districtName(u.districtCode, 'zh-CN') : '' }}</td>
                <td>{{ TRUST_TEXT[u.trustLevel] }}</td>
                <td><span class="stamp">{{ STATUS_TEXT[u.status] }}</span></td>
                <td class="num">{{ u.questionCount }}</td>
                <td class="mono small">{{ new Date(u.createdAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Hong_Kong' }) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="admin-panel">
        <h2>账号详情</h2>
        <p v-if="detailLoading" class="admin-hint">载入中…</p>
        <p v-else-if="!detail" class="admin-hint">点击左侧账号查看详情与操作。</p>
        <template v-else>
          <dl class="admin-kv">
            <dt>用户名</dt>
            <dd>{{ detail.username }}</dd>
            <dt>昵称</dt>
            <dd>{{ detail.nickname }}</dd>
            <dt>状态</dt>
            <dd>{{ STATUS_TEXT[detail.status] }}</dd>
            <dt>信任等级</dt>
            <dd>{{ TRUST_TEXT[detail.trustLevel] }}</dd>
            <dt>邮箱</dt>
            <dd>{{ detail.email ?? '—' }}</dd>
            <dt>邀请码</dt>
            <dd>{{ detail.inviteCode ?? '—' }}</dd>
            <dt>注册时间</dt>
            <dd>{{ new Date(detail.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) }}</dd>
            <dt>最近登录</dt>
            <dd>{{ detail.lastLoginAt ? new Date(detail.lastLoginAt).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong', hour12: false }) : '—' }}</dd>
          </dl>

          <template v-if="admin.isSuperAdmin">
            <hr style="border: 0; border-top: 1px solid var(--c-line); margin: 14px 0" />
            <div class="field">
              <label class="label" for="user-reason">操作原因（必填，写入审计日志）</label>
              <input id="user-reason" v-model="actionForm.reason" class="input" type="text" maxlength="200" />
            </div>
            <div class="admin-row" style="margin-bottom: 10px">
              <button type="button" class="btn btn--secondary btn--sm" @click="doAction('mute')">禁言</button>
              <button type="button" class="btn btn--danger btn--sm" @click="doAction('ban')">封禁</button>
              <button type="button" class="btn btn--secondary btn--sm" @click="doAction('unban')">解封 / 恢复正常</button>
            </div>
            <div class="admin-row" style="margin-bottom: 10px">
              <select v-model="actionForm.trustLevel" class="select" style="width: 160px" aria-label="信任等级">
                <option value="">选择等级…</option>
                <option value="NEW">新账号（1 题/天）</option>
                <option value="VERIFIED">已验证（3 题/天）</option>
                <option value="TRUSTED">可信（5 题/天）</option>
              </select>
              <button type="button" class="btn btn--secondary btn--sm" @click="doAction('trust')">调整信任等级</button>
            </div>
            <div class="admin-row" style="margin-bottom: 10px">
              <button type="button" class="btn btn--secondary btn--sm" @click="resetPassword">生成一次性重置码</button>
              <button type="button" class="btn btn--danger btn--sm" @click="deleteUser">注销并匿名化</button>
            </div>
            <p v-if="resetCode" class="notice">
              一次性重置码（只显示这一次，请线下转交）：<span class="mono">{{ resetCode }}</span>
            </p>
          </template>
          <p v-else class="admin-hint">当前角色（编辑）只能查看，不能修改账号状态。</p>

          <h2 style="margin-top: 16px">最近提问（{{ detail.questions.length }}）</h2>
          <ul class="admin-hint" style="display: flex; flex-direction: column; gap: 6px; font-size: 13px">
            <li v-for="q in detail.questions" :key="q.id">
              <RouterLink :to="`/admin/questions/${q.id}`">{{ q.title }}</RouterLink>
              <span>（{{ q.status }}）</span>
            </li>
            <li v-if="detail.questions.length === 0">暂无提问</li>
          </ul>
        </template>
      </div>
    </div>

    <div v-if="totalPages > 1" class="admin-row" style="justify-content: center">
      <button type="button" class="btn btn--secondary btn--sm" :disabled="page <= 1" @click="page -= 1">上一页</button>
      <span class="mono small">{{ page }} / {{ totalPages }}（共 {{ total }} 个账号）</span>
      <button type="button" class="btn btn--secondary btn--sm" :disabled="page >= totalPages" @click="page += 1">下一页</button>
    </div>
  </div>
</template>
