import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Locale } from '@yunqiao/shared';
import { detectLocale, rememberLocale, setI18nLocale } from '@/locales';

export const useLocaleStore = defineStore('locale', () => {
  const locale = ref<Locale>(detectLocale());

  function apply(next: Locale, persist = true) {
    locale.value = next;
    setI18nLocale(next);
    if (persist) rememberLocale(next);
  }

  return { locale, apply };
});
