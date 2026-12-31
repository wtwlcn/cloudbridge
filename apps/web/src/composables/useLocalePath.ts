import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Locale } from '@yunqiao/shared';
import { useLocaleStore } from '@/stores/locale';

const LOCALES: Locale[] = ['zh-CN', 'zh-TW'];

/** 生成带语言前缀的站内路径，以及切换语言时“停留在当前页”的跳转。 */
export function useLocalePath() {
  const route = useRoute();
  const router = useRouter();
  const localeStore = useLocaleStore();

  const locale = computed<Locale>(() => {
    const param = route.params.locale;
    if (LOCALES.includes(param as Locale)) return param as Locale;
    return localeStore.locale;
  });

  const path = (to: string) => {
    if (to === '/') return `/${locale.value}`;
    return `/${locale.value}${to.startsWith('/') ? to : `/${to}`}`;
  };

  const absolute = (to: string) => {
    const [base, hash] = to.split('#');
    const resolved = path(base ?? '/');
    return hash ? `${resolved}#${hash}` : resolved;
  };

  async function switchLocale(next: Locale) {
    if (next === locale.value) return;
    const current = route.fullPath;
    const target = current.replace(/^\/(zh-CN|zh-TW)(?=\/|$|\?)/, `/${next}`);
    await router.push(target === current ? path('/') : target);
  }

  return { locale, path, absolute, switchLocale, router };
}
