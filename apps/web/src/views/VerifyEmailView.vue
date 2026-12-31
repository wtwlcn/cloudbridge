<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { verifyEmail } from '@/api';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';

const { t } = useI18n();
const { path } = useLocalePath();
const route = useRoute();
const auth = useAuthStore();

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const state = ref<'loading' | 'done' | 'invalid'>('loading');

onMounted(async () => {
  if (!token.value) {
    state.value = 'invalid';
    return;
  }
  try {
    await verifyEmail(token.value);
    state.value = 'done';
    await auth.fetchProfile(true);
  } catch {
    state.value = 'invalid';
  }
});
</script>

<template>
  <div class="auth-page">
    <div class="auth-card panel">
      <template v-if="state === 'loading'">
        <h1 class="auth-title">{{ t('common.loading') }}</h1>
      </template>
      <template v-else-if="state === 'done'">
        <h1 class="auth-title">{{ t('auth.verifyDoneTitle') }}</h1>
        <p class="muted auth-sub">{{ t('auth.verifyDoneBody') }}</p>
        <RouterLink :to="path('/')" class="btn btn--primary btn-block">{{ t('notFound.home') }}</RouterLink>
      </template>
      <template v-else>
        <h1 class="auth-title">{{ t('auth.resetInvalidTitle') }}</h1>
        <p class="muted auth-sub">{{ t('auth.resetInvalidBody') }}</p>
        <RouterLink :to="path('/account')" class="btn btn--primary btn-block">{{ t('nav.account') }}</RouterLink>
      </template>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  padding: var(--s-7) 16px;
  display: flex;
  justify-content: center;
}

.auth-card {
  width: min(440px, 100%);
}

.auth-title {
  font-size: 28px;
}

.auth-sub {
  margin: var(--s-2) 0 var(--s-5);
  font-size: 14px;
}
</style>
