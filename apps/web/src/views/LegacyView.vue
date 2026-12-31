<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { TopicCode } from '@yunqiao/shared';
import LegacyModuleHost from '@/legacy/LegacyModuleHost.vue';
import { useLocalePath } from '@/composables/useLocalePath';

type LegacyKey = 'structure' | 'forces' | 'cockpit';

const route = useRoute();
const { t } = useI18n();
const { locale, path } = useLocalePath();

const META: Record<LegacyKey, { key: string; topic: TopicCode }> = {
  structure: { key: 'aircraft', topic: 'AIRCRAFT' },
  forces: { key: 'principles', topic: 'PRINCIPLES' },
  cockpit: { key: 'cockpit', topic: 'PRINCIPLES' },
};

const moduleKey = computed<LegacyKey>(() => (route.meta.legacy as LegacyKey) ?? 'structure');
const meta = computed(() => META[moduleKey.value]);
const askLink = computed(() => ({ path: path('/ask'), query: { topic: meta.value.topic } }));
</script>

<template>
  <div class="legacy-page">
    <div class="container">
      <nav class="crumbs" :aria-label="t('knowledge.breadcrumb')">
        <RouterLink :to="path('/knowledge')" class="crumbs__link">{{ t('nav.knowledge') }}</RouterLink>
        <span aria-hidden="true">/</span>
        <span>{{ t(`knowledge.${meta.key}.title`) }}</span>
      </nav>

      <header class="page-head">
        <p class="eyebrow">{{ t(`knowledge.${meta.key}.eyebrow`) }}</p>
        <h1>{{ t(`knowledge.${meta.key}.title`) }}</h1>
        <p>{{ t(`knowledge.${meta.key}.lead`) }}</p>
      </header>

      <p v-if="locale === 'zh-TW'" class="notice notice--info legacy-note">{{ t('knowledge.zhTwAutoNote') }}</p>

      <LegacyModuleHost :module="moduleKey" />

      <section class="legacy-cta">
        <div>
          <h2>{{ t('knowledge.ctaTitle') }}</h2>
          <p>{{ t('knowledge.ctaBody') }}</p>
        </div>
        <div class="legacy-cta__actions">
          <RouterLink :to="askLink" class="btn btn--primary">{{ t('knowledge.ctaAsk') }}</RouterLink>
          <RouterLink :to="path('/knowledge')" class="btn btn--secondary">{{ t('knowledge.backHub') }}</RouterLink>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.legacy-page {
  padding-bottom: var(--s-7);
}

.crumbs {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-4) 0 0;
  font-size: 13px;
  color: var(--c-muted);
}

.crumbs__link {
  color: var(--c-teal);
  text-decoration: none;
  min-height: 32px;
  display: inline-flex;
  align-items: center;
}

.crumbs__link:hover {
  text-decoration: underline;
}

.page-head {
  padding: var(--s-5) 0 var(--s-5);
}

.legacy-note {
  margin-bottom: var(--s-4);
}

.legacy-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-5);
  margin-top: var(--s-7);
  padding-top: var(--s-5);
  border-top: 1px solid var(--c-line);
}

.legacy-cta h2 {
  font-size: 22px;
}

.legacy-cta p {
  margin-top: var(--s-2);
  color: var(--c-muted);
  max-width: 42em;
}

.legacy-cta__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-3);
}

@media (max-width: 600px) {
  .legacy-cta {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
