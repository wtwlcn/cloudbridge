<script setup lang="ts">
import { useLocalePath } from '@/composables/useLocalePath';

const { locale, switchLocale } = useLocalePath();
</script>

<template>
  <div class="lang" role="group" aria-label="语言 / 語言">
    <button
      type="button"
      class="lang__btn"
      :class="{ 'is-active': locale === 'zh-CN' }"
      :aria-pressed="locale === 'zh-CN'"
      @click="switchLocale('zh-CN')"
    >
      {{ locale === 'zh-TW' ? '簡體' : '简体' }}
    </button>
    <span class="lang__sep" aria-hidden="true">/</span>
    <button
      type="button"
      class="lang__btn"
      :class="{ 'is-active': locale === 'zh-TW' }"
      :aria-pressed="locale === 'zh-TW'"
      @click="switchLocale('zh-TW')"
    >
      繁體
    </button>
  </div>
</template>

<style scoped>
.lang {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
  color: var(--c-muted);
}

.lang__btn {
  min-height: 32px;
  padding: 0 6px;
  border: 0;
  background: transparent;
  color: var(--c-muted);
  font-size: 13px;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
}

.lang__btn.is-active {
  color: var(--c-ink);
  text-decoration-color: var(--c-ink);
}

.lang__btn:hover {
  color: var(--c-ink);
}

.lang__sep {
  opacity: 0.5;
}
</style>
