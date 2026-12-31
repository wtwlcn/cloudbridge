<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import BrandMark from './BrandMark.vue';
import LangSwitch from './LangSwitch.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';

const { t } = useI18n();
const { path, router } = useLocalePath();
const route = useRoute();
const auth = useAuthStore();

const drawerOpen = ref(false);
const menuOpen = ref(false);

watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false;
    menuOpen.value = false;
  },
);

function goAsk() {
  drawerOpen.value = false;
  if (auth.isLoggedIn) {
    void router.push(path('/ask'));
  } else {
    void router.push({ path: path('/login'), query: { redirect: path('/ask') } });
  }
}

async function logout() {
  await auth.logout();
  menuOpen.value = false;
  const locale = (route.params.locale as string) ?? 'zh-CN';
  await router.push(`/${locale}`);
}
</script>

<template>
  <header class="site-header">
    <div class="container site-header__inner">
      <RouterLink :to="path('/')" class="site-header__brand" :aria-label="t('brand.name')">
        <BrandMark />
      </RouterLink>

      <nav class="site-nav" :aria-label="t('nav.menu')">
        <RouterLink :to="path('/')" class="site-nav__link" exact-active-class="is-active">
          {{ t('nav.home') }}
        </RouterLink>
        <RouterLink :to="path('/qa')" class="site-nav__link" active-class="is-active">
          {{ t('nav.qa') }}
        </RouterLink>
        <RouterLink :to="path('/map')" class="site-nav__link" active-class="is-active">
          {{ t('nav.map') }}
        </RouterLink>
        <RouterLink :to="path('/knowledge')" class="site-nav__link" active-class="is-active">
          {{ t('nav.knowledge') }}
        </RouterLink>
        <RouterLink :to="path('/about')" class="site-nav__link" active-class="is-active">
          {{ t('nav.about') }}
        </RouterLink>
      </nav>

      <div class="site-header__right">
        <LangSwitch />
        <template v-if="auth.isLoggedIn && auth.profile">
          <div class="account-menu">
            <button
              type="button"
              class="account-menu__trigger"
              :aria-expanded="menuOpen"
              aria-haspopup="menu"
              @click="menuOpen = !menuOpen"
            >
              {{ auth.profile.nickname }}
              <span aria-hidden="true" class="account-menu__caret">▾</span>
            </button>
            <ul v-if="menuOpen" class="account-menu__list" role="menu">
              <li role="none">
                <RouterLink role="menuitem" :to="path('/my-questions')" class="account-menu__item">
                  {{ t('nav.myQuestions') }}
                </RouterLink>
              </li>
              <li role="none">
                <RouterLink role="menuitem" :to="path('/account')" class="account-menu__item">
                  {{ t('nav.account') }}
                </RouterLink>
              </li>
              <li role="none">
                <button type="button" role="menuitem" class="account-menu__item" @click="logout">
                  {{ t('nav.logout') }}
                </button>
              </li>
            </ul>
          </div>
        </template>
        <template v-else>
          <RouterLink :to="path('/login')" class="site-header__auth">{{ t('nav.login') }}</RouterLink>
          <RouterLink :to="path('/register')" class="site-header__auth">{{ t('nav.register') }}</RouterLink>
        </template>

        <button type="button" class="btn btn--primary site-header__cta" @click="goAsk">
          {{ t('nav.ask') }}
        </button>

        <button
          type="button"
          class="site-header__burger"
          :aria-label="drawerOpen ? t('nav.closeMenu') : t('nav.openMenu')"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = !drawerOpen"
        >
          <span aria-hidden="true">{{ drawerOpen ? '×' : '☰' }}</span>
        </button>
      </div>
    </div>

    <div v-if="drawerOpen" class="site-drawer">
      <nav class="container site-drawer__nav" :aria-label="t('nav.menu')">
        <RouterLink :to="path('/')" class="site-drawer__link">{{ t('nav.home') }}</RouterLink>
        <RouterLink :to="path('/qa')" class="site-drawer__link">{{ t('nav.qa') }}</RouterLink>
        <RouterLink :to="path('/map')" class="site-drawer__link">{{ t('nav.map') }}</RouterLink>
        <RouterLink :to="path('/knowledge')" class="site-drawer__link">{{ t('nav.knowledge') }}</RouterLink>
        <RouterLink :to="path('/about')" class="site-drawer__link">{{ t('nav.about') }}</RouterLink>
        <template v-if="auth.isLoggedIn">
          <RouterLink :to="path('/my-questions')" class="site-drawer__link">{{ t('nav.myQuestions') }}</RouterLink>
          <RouterLink :to="path('/account')" class="site-drawer__link">{{ t('nav.account') }}</RouterLink>
          <button type="button" class="site-drawer__link site-drawer__link--btn" @click="logout">
            {{ t('nav.logout') }}
          </button>
        </template>
        <template v-else>
          <RouterLink :to="path('/login')" class="site-drawer__link">{{ t('nav.login') }}</RouterLink>
          <RouterLink :to="path('/register')" class="site-drawer__link">{{ t('nav.register') }}</RouterLink>
        </template>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--c-paper);
  border-bottom: 1px solid var(--c-line);
}

.site-header__inner {
  display: flex;
  align-items: center;
  gap: var(--s-5);
  min-height: 68px;
}

.site-header__brand {
  text-decoration: none;
  flex-shrink: 0;
}

.site-nav {
  display: flex;
  align-items: center;
  gap: var(--s-5);
  margin-left: var(--s-4);
}

.site-nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--c-ink);
  text-decoration: none;
  font-size: 15px;
  white-space: nowrap;
}

.site-nav__link:hover {
  color: var(--c-teal);
}

.site-nav__link.is-active {
  color: var(--c-teal);
}

.site-nav__link.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 6px;
  height: 1px;
  background: var(--c-teal);
}

.site-header__right {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  margin-left: auto;
}

.site-header__auth {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 4px;
  color: var(--c-ink);
  text-decoration: none;
  font-size: 15px;
  white-space: nowrap;
}

.site-header__auth:hover {
  color: var(--c-teal);
  text-decoration: underline;
}

.site-header__cta {
  white-space: nowrap;
}

.site-header__burger {
  display: none;
  width: 44px;
  height: 44px;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  background: var(--c-surface);
  font-size: 18px;
  line-height: 1;
}

.account-menu {
  position: relative;
}

.account-menu__trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  max-width: 140px;
  padding: 0 8px;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  background: var(--c-surface);
  font-size: 15px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-menu__caret {
  font-size: 11px;
  color: var(--c-muted);
}

.account-menu__list {
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
  min-width: 160px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius);
  padding: 4px 0;
  z-index: 50;
}

.account-menu__item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  background: transparent;
  color: var(--c-ink);
  text-decoration: none;
  font-size: 15px;
  text-align: left;
}

.account-menu__item:hover {
  background: var(--c-teal-soft);
}

.site-drawer {
  display: none;
  border-top: 1px solid var(--c-line);
  background: var(--c-surface);
}

.site-drawer__nav {
  display: flex;
  flex-direction: column;
  padding: var(--s-2) 0 var(--s-4);
}

.site-drawer__link {
  display: flex;
  align-items: center;
  min-height: 48px;
  border-bottom: 1px solid var(--c-line);
  color: var(--c-ink);
  text-decoration: none;
  font-size: 16px;
}

.site-drawer__link--btn {
  border-top: 0;
  border-left: 0;
  border-right: 0;
  border-bottom: 1px solid var(--c-line);
  background: transparent;
  text-align: left;
  width: 100%;
  padding: 0;
}

@media (max-width: 1080px) {
  .site-nav {
    display: none;
  }

  .site-header__burger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .site-header__cta {
    display: none;
  }

  .site-drawer {
    display: block;
  }
}

@media (max-width: 600px) {
  .site-header__auth {
    display: none;
  }

  .site-header__inner {
    min-height: 60px;
    gap: var(--s-2);
  }

  .site-header__right {
    gap: 6px;
  }
}
</style>
