<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useLocalePath } from '@/composables/useLocalePath';
import { useBootstrapStore } from '@/stores/bootstrap';

const { t } = useI18n();
const { path } = useLocalePath();
const boot = useBootstrapStore();
</script>

<template>
  <footer class="site-footer">
    <div class="container site-footer__grid">
      <div class="site-footer__about">
        <p class="site-footer__brand">{{ t('brand.name') }}</p>
        <p class="site-footer__text">{{ t('footer.intro') }}</p>
      </div>

      <nav class="site-footer__col" :aria-label="t('footer.links')">
        <p class="site-footer__heading">{{ t('footer.links') }}</p>
        <RouterLink :to="path('/qa')" class="site-footer__link">{{ t('nav.qa') }}</RouterLink>
        <RouterLink :to="path('/map')" class="site-footer__link">{{ t('nav.map') }}</RouterLink>
        <RouterLink :to="path('/about')" class="site-footer__link">{{ t('nav.about') }}</RouterLink>
      </nav>

      <nav class="site-footer__col" :aria-label="t('footer.legal')">
        <p class="site-footer__heading">{{ t('footer.legal') }}</p>
        <RouterLink :to="path('/privacy')" class="site-footer__link">{{ t('footer.privacy') }}</RouterLink>
        <RouterLink :to="path('/terms')" class="site-footer__link">{{ t('footer.terms') }}</RouterLink>
      </nav>

      <div class="site-footer__col">
        <p class="site-footer__heading">{{ t('footer.contact') }}</p>
        <a v-if="boot.settings.contactEmail" :href="`mailto:${boot.settings.contactEmail}`" class="site-footer__link">
          {{ boot.settings.contactEmail }}
        </a>
        <span v-else class="site-footer__link site-footer__link--muted">{{ t('footer.contactUnset') }}</span>
      </div>
    </div>

    <div class="container site-footer__bottom">
      <p>{{ t('footer.mapSource') }}</p>
      <p>{{ t('footer.credit') }}</p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  background: var(--c-footer);
  color: #f4f0e6;
  padding: var(--s-7) 0 var(--s-5);
  margin-top: var(--s-8);
}

.site-footer__grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr 1.2fr;
  gap: var(--s-6);
}

.site-footer__brand {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
  margin-bottom: var(--s-3);
}

.site-footer__text {
  font-size: 14px;
  line-height: 1.7;
  color: rgba(244, 240, 230, 0.78);
  max-width: 40ch;
}

.site-footer__heading {
  font-size: 12px;
  color: rgba(244, 240, 230, 0.62);
  margin-bottom: var(--s-3);
}

.site-footer__col {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.site-footer__link {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  color: rgba(244, 240, 230, 0.92);
  text-decoration: none;
  font-size: 14px;
}

.site-footer__link:hover {
  color: #fff;
  text-decoration: underline;
}

.site-footer__link--muted {
  color: rgba(244, 240, 230, 0.55);
}

.site-footer__bottom {
  margin-top: var(--s-6);
  padding-top: var(--s-4);
  border-top: 1px solid rgba(244, 240, 230, 0.18);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--s-2);
  font-size: 12px;
  color: rgba(244, 240, 230, 0.62);
}

@media (max-width: 900px) {
  .site-footer__grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 520px) {
  .site-footer__grid {
    grid-template-columns: 1fr;
    gap: var(--s-5);
  }
}
</style>
