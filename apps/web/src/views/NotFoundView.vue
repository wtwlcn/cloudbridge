<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useLocalePath } from '@/composables/useLocalePath';

const { t } = useI18n();
const { path, locale } = useLocalePath();
</script>

<template>
  <div class="container nf">
    <p class="eyebrow mono">404</p>
    <h1>{{ t('notFound.title') }}</h1>
    <p class="muted">{{ t('notFound.body') }}</p>
    <div class="row nf__actions">
      <RouterLink :to="`/${locale}`" class="btn btn--primary">{{ t('notFound.home') }}</RouterLink>
      <RouterLink :to="path('/qa')" class="btn btn--secondary">{{ t('notFound.qa') }}</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.nf {
  padding-top: var(--s-8);
  padding-bottom: var(--s-8);
  max-width: 640px;
}

.nf h1 {
  margin-bottom: var(--s-3);
}

.nf__actions {
  margin-top: var(--s-6);
}
</style>
