<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppHeader from '@/components/AppHeader.vue';
import AnnouncementBar from '@/components/AnnouncementBar.vue';
import AppFooter from '@/components/AppFooter.vue';
import ToastHost from '@/components/ToastHost.vue';
import { useLocaleStore } from '@/stores/locale';
import { useAuthStore } from '@/stores/auth';
import { useBootstrapStore } from '@/stores/bootstrap';
import { useLocalePath } from '@/composables/useLocalePath';

const route = useRoute();
const { t } = useI18n();
const localeStore = useLocaleStore();
const auth = useAuthStore();
const boot = useBootstrapStore();
const { path, locale } = useLocalePath();

const isAdmin = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'));
const showMobileAsk = computed(() => !isAdmin.value && !route.path.endsWith('/ask'));

watch(
  () => locale.value,
  (value) => {
    if (!isAdmin.value) localeStore.apply(value);
  },
  { immediate: true },
);

watch(locale, async () => {
  if (!isAdmin.value) {
    await auth.fetchProfile(true);
    await boot.load(locale.value, true);
  }
});

onMounted(async () => {
  if (isAdmin.value) return;
  void auth.fetchProfile();
  await boot.load(locale.value);
});

function goAsk() {
  if (auth.isLoggedIn) return;
  void Promise.resolve();
}
</script>

<template>
  <div v-if="!isAdmin" class="site">
    <a class="skip-link" href="#main">{{ t('nav.skipToContent') }}</a>
    <AppHeader />
    <AnnouncementBar />
    <div v-if="boot.settings.maintenanceMode" class="maintenance-banner" role="status">
      {{ boot.settings.maintenanceMessage || t('maintenance.banner') }}
    </div>
    <main id="main" class="site-main">
      <RouterView v-slot="{ Component, route: current }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="current.path" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter />
    <div v-if="showMobileAsk" class="mobile-ask">
      <RouterLink
        :to="auth.isLoggedIn ? path('/ask') : { path: path('/login'), query: { redirect: path('/ask') } }"
        class="btn btn--primary btn-block"
        @click="goAsk"
      >
        {{ t('nav.ask') }}
      </RouterLink>
    </div>
  </div>
  <div v-else class="admin-root">
    <RouterView />
  </div>
  <ToastHost />
</template>

<style scoped>
.site {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.site-main {
  flex: 1;
}

.maintenance-banner {
  background: var(--c-ink);
  color: var(--c-paper);
  text-align: center;
  padding: var(--s-2) var(--s-4);
  font-size: 14px;
}

.mobile-ask {
  display: none;
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 35;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
  background: var(--c-paper);
  border-top: 1px solid var(--c-line);
}

@media (max-width: 768px) {
  .mobile-ask {
    display: block;
  }

  .site {
    padding-bottom: 72px;
  }
}
</style>
