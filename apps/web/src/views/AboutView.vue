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
        <h1>{{ t('about.title') }}</h1>
      </div>
    </div>

    <div class="container about-page">
      <section class="about-block">
        <h2>{{ t('about.introTitle') }}</h2>
        <p>{{ t('about.introBody') }}</p>
      </section>

      <section class="about-block">
        <h2>{{ t('about.teamTitle') }}</h2>
        <p>{{ t('about.teamBody') }}</p>
      </section>

      <section class="about-block about-split">
        <div>
          <h2>{{ t('about.citiesTitle') }}</h2>
          <p>{{ t('about.citiesBody') }}</p>
        </div>
        <div class="photo-slot" role="img" :aria-label="t('about.photoNote')">
          <span>{{ t('about.photoNote') }}</span>
        </div>
      </section>

      <section class="about-block">
        <h2>{{ t('about.contactTitle') }}</h2>
        <p>
          {{ t('about.contactBody') }}
          <a v-if="boot.settings.contactEmail" :href="`mailto:${boot.settings.contactEmail}`">{{ boot.settings.contactEmail }}</a>
          <span v-else class="muted">{{ t('footer.contactUnset') }}</span>
        </p>
      </section>

      <section class="about-block">
        <h2>{{ t('about.faqTitle') }}</h2>
        <dl class="faq">
          <div class="faq__item">
            <dt>{{ t('about.faq1Q') }}</dt>
            <dd>{{ t('about.faq1A') }}</dd>
          </div>
          <div class="faq__item">
            <dt>{{ t('about.faq2Q') }}</dt>
            <dd>{{ t('about.faq2A') }}</dd>
          </div>
          <div class="faq__item">
            <dt>{{ t('about.faq3Q') }}</dt>
            <dd>{{ t('about.faq3A') }}</dd>
          </div>
          <div class="faq__item">
            <dt>{{ t('about.faq4Q') }}</dt>
            <dd>{{ t('about.faq4A') }}</dd>
          </div>
          <div class="faq__item">
            <dt>{{ t('about.faq5Q') }}</dt>
            <dd>{{ t('about.faq5A') }}</dd>
          </div>
        </dl>
      </section>

      <p class="about-links">
        <RouterLink :to="path('/privacy')">{{ t('footer.privacy') }}</RouterLink>
        <RouterLink :to="path('/terms')">{{ t('footer.terms') }}</RouterLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.about-page {
  max-width: 820px;
  padding-top: var(--s-6);
  padding-bottom: var(--s-8);
}

.about-block {
  padding: var(--s-5) 0;
  border-bottom: 1px solid var(--c-line);
}

.about-block h2 {
  font-size: 22px;
  margin-bottom: var(--s-3);
}

.about-block p {
  max-width: 62em;
}

.about-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-5);
  align-items: start;
}

.photo-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 150px;
  border: 1px dashed var(--c-line);
  border-radius: var(--radius-panel);
  color: var(--c-muted);
  font-size: 13px;
  text-align: center;
  padding: var(--s-4);
  background: var(--c-surface);
}

.faq {
  margin: 0;
}

.faq__item {
  padding: var(--s-4) 0;
  border-top: 1px solid var(--c-line);
}

.faq__item:first-child {
  border-top: 0;
}

.faq dt {
  font-weight: 600;
  margin-bottom: var(--s-2);
}

.faq dd {
  margin: 0;
  color: var(--c-muted);
}

.about-links {
  display: flex;
  gap: var(--s-5);
  padding-top: var(--s-5);
}

@media (max-width: 640px) {
  .about-split {
    grid-template-columns: 1fr;
  }
}
</style>
