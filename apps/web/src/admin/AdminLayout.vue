<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAdminStore } from '@/stores/admin';

const admin = useAdminStore();
const router = useRouter();
const streamError = ref(false);
let source: EventSource | null = null;

onMounted(async () => {
  await admin.fetchProfile();
  // 后台 SSE：待审核数量提醒
  try {
    source = new EventSource('/api/v1/admin/events');
    source.addEventListener('admin.pending', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { pending?: number };
        if (typeof data.pending === 'number') admin.setPending(data.pending);
      } catch {
        // 忽略坏帧
      }
    });
    source.onerror = () => {
      streamError.value = true;
    };
    source.onopen = () => {
      streamError.value = false;
    };
  } catch {
    streamError.value = true;
  }
});

onBeforeUnmount(() => {
  source?.close();
});

async function logout() {
  await admin.logout();
  await router.push('/admin/login');
}
</script>

<template>
  <div class="admin-shell">
    <aside class="admin-side">
      <div class="admin-side__brand">
        <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="6" fill="var(--c-teal)" />
          <path d="M12 40c6-14 14-14 20 0" fill="none" stroke="var(--c-paper)" stroke-width="4" stroke-linecap="round" />
          <path d="M32 40c6-14 14-14 20 0" fill="none" stroke="var(--c-paper)" stroke-width="4" stroke-linecap="round" />
          <path d="M10 48h44" stroke="var(--c-signal)" stroke-width="2.5" stroke-linecap="round" />
          <rect x="46" y="46" width="8" height="8" fill="var(--c-signal)" />
        </svg>
        云桥后台
      </div>

      <nav class="admin-nav" aria-label="后台导航">
        <RouterLink to="/admin" class="admin-nav__link" exact-active-class="router-link-active">仪表盘</RouterLink>
        <RouterLink to="/admin/questions" class="admin-nav__link">
          问题审核
          <span v-if="admin.pending > 0" class="admin-badge" :aria-label="`待审核 ${admin.pending}`">{{ admin.pending }}</span>
        </RouterLink>
        <RouterLink to="/admin/knowledge" class="admin-nav__link">知识文章</RouterLink>
        <RouterLink to="/admin/announcements" class="admin-nav__link">站内公告</RouterLink>
        <RouterLink v-if="admin.isSuperAdmin" to="/admin/invite-codes" class="admin-nav__link">学校邀请码</RouterLink>
        <RouterLink to="/admin/users" class="admin-nav__link">学生账号</RouterLink>
        <RouterLink v-if="admin.isSuperAdmin" to="/admin/settings" class="admin-nav__link">站点设置</RouterLink>
        <RouterLink v-if="admin.isSuperAdmin" to="/admin/audit" class="admin-nav__link">审计日志</RouterLink>
      </nav>
    </aside>

    <div class="admin-main">
      <header class="admin-topbar">
        <span class="admin-hint">
          {{ streamError ? '待审核提醒已断开，刷新页面可重连' : '待审核数量自动更新' }}
        </span>
        <div class="admin-row">
          <span v-if="admin.profile" class="small">
            {{ admin.profile.displayName }}（{{ admin.profile.role === 'SUPERADMIN' ? '超级管理员' : '编辑' }}）
          </span>
          <button type="button" class="btn btn--secondary btn--sm" @click="logout">退出</button>
        </div>
      </header>

      <main class="admin-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<script lang="ts">
import './admin.css';
</script>
