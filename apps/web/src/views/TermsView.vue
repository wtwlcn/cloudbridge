<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useLocalePath } from '@/composables/useLocalePath';
import { useBootstrapStore } from '@/stores/bootstrap';

const { t } = useI18n();
const { path } = useLocalePath();
const boot = useBootstrapStore();
</script>

<template>
  <div>
    <div class="page-head">
      <div class="container">
        <h1>{{ t('terms.title') }}</h1>
        <p class="small">{{ t('terms.updated') }}</p>
      </div>
    </div>

    <article class="container legal">
      <section>
        <h2>{{ t('terms.s1Title') }}</h2>
        <p>{{ t('terms.s1Body') }}</p>
      </section>
      <section>
        <h2>{{ t('terms.s2Title') }}</h2>
        <p>{{ t('terms.s2Body') }}</p>
      </section>
      <section>
        <h2>{{ t('terms.s3Title') }}</h2>
        <p>{{ t('terms.s3Body') }}</p>
      </section>
      <section>
        <h2>{{ t('terms.s4Title') }}</h2>
        <p>{{ t('terms.s4Body') }}</p>
      </section>
      <section>
        <h2>{{ t('terms.s5Title') }}</h2>
        <p>{{ t('terms.s5Body') }}</p>
      </section>
      <section>
        <h2>{{ t('terms.s6Title') }}</h2>
        <p>{{ t('terms.s6Body') }}</p>
      </section>
      <section>
        <h2>{{ t('terms.s7Title') }}</h2>
        <p>
          {{ t('terms.s7Body') }}
          <a v-if="boot.settings.contactEmail" :href="`mailto:${boot.settings.contactEmail}`">{{ boot.settings.contactEmail }}</a>
          <span v-else class="muted">{{ t('footer.contactUnset') }}</span>
        </p>
      </section>

      <p class="legal__links">
        <RouterLink :to="path('/privacy')">{{ t('terms.seePrivacy') }}</RouterLink>
        <RouterLink :to="path('/about')">{{ t('terms.seeAbout') }}</RouterLink>
      </p>
    </article>
  </div>
</template>

<style scoped>
.legal {
  max-width: 760px;
  padding-top: var(--s-6);
  padding-bottom: var(--s-8);
}

.legal section {
  padding: var(--s-4) 0;
  border-bottom: 1px solid var(--c-line);
}

.legal h2 {
  font-size: 20px;
  margin-bottom: var(--s-3);
}

.legal p {
  max-width: 62em;
}

.legal__links {
  display: flex;
  gap: var(--s-5);
  padding-top: var(--s-5);
}
</style>
