<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { QuestionListItemDto, RegionCode, TopicCode } from '@yunqiao/shared';
import { districtsOfRegion, REGION_CODES, TOPICS } from '@yunqiao/shared';
import { fetchQuestions } from '@/api';
import EmptyState from '@/components/EmptyState.vue';
import QuestionRow from '@/components/QuestionRow.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';

const { t } = useI18n();
const { locale, path, router } = useLocalePath();
const route = useRoute();
const auth = useAuthStore();

const items = ref<QuestionListItemDto[]>([]);
const total = ref(0);
const loading = ref(true);
const failed = ref(false);
const filtersOpen = ref(false);

const searchInput = ref('');
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / 10)));

const q = computed(() => {
  const qv = route.query;
  return {
    region: (qv.region as RegionCode | undefined) ?? '',
    district: (qv.district as string | undefined) ?? '',
    topic: (qv.topic as TopicCode | undefined) ?? '',
    status: (qv.status as string | undefined) ?? 'ALL',
    sort: (qv.sort as string | undefined) ?? 'latest',
    q: (qv.q as string | undefined) ?? '',
    page: Math.max(1, Number(qv.page ?? 1) || 1),
  };
});

const districtOptions = computed(() => {
  const region = q.value.region;
  if (region === 'HK' || region === 'MO' || region === 'GD') return districtsOfRegion(region);
  return REGION_CODES.flatMap((r) => districtsOfRegion(r));
});

function setQuery(patch: Record<string, string | number | undefined>) {
  const next: Record<string, string> = {};
  const merged: Record<string, string | number | undefined> = { ...q.value, ...patch };
  if (merged.region) next.region = String(merged.region);
  if (merged.district) next.district = String(merged.district);
  if (merged.topic) next.topic = String(merged.topic);
  if (merged.status && merged.status !== 'ALL') next.status = String(merged.status);
  if (merged.sort && merged.sort !== 'latest') next.sort = String(merged.sort);
  if (merged.q) next.q = String(merged.q);
  if (merged.page && Number(merged.page) > 1) next.page = String(merged.page);
  void router.push({ path: route.path, query: next });
}

function clearFilters() {
  searchInput.value = '';
  void router.push({ path: route.path, query: {} });
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const res = await fetchQuestions(
      {
        region: q.value.region || undefined,
        district: q.value.district || undefined,
        topic: q.value.topic || undefined,
        status: q.value.status || 'ALL',
        sort: q.value.sort,
        q: q.value.q || undefined,
        page: q.value.page,
        pageSize: 10,
      },
      locale.value,
    );
    items.value = res.data.items;
    total.value = res.meta?.total ?? res.data.items.length;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.query,
  () => {
    searchInput.value = q.value.q;
    void load();
  },
  { immediate: true },
);

watch(locale, () => void load());

function submitSearch() {
  setQuery({ q: searchInput.value.trim() || undefined, page: 1 });
}

const askTarget = computed(() =>
  auth.isLoggedIn
    ? path('/ask')
    : { path: path('/login'), query: { redirect: path('/ask') } },
);
</script>

<template>
  <div>
    <div class="page-head">
      <div class="container">
        <h1>{{ t('qa.title') }}</h1>
        <p>{{ t('qa.subtitle') }}</p>
      </div>
    </div>

    <div class="container">
      <!-- 地区 Tab + 搜索 -->
      <div class="qa-top">
        <div class="qa-tabs" role="group" :aria-label="t('qa.regionTabs')">
          <button
            type="button"
            class="qa-tab"
            :class="{ 'is-active': !q.region }"
            :aria-pressed="!q.region"
            @click="setQuery({ region: undefined, district: undefined, page: 1 })"
          >
            {{ t('common.all') }}
          </button>
          <button
            v-for="r in REGION_CODES"
            :key="r"
            type="button"
            class="qa-tab"
            :class="{ 'is-active': q.region === r }"
            :aria-pressed="q.region === r"
            @click="setQuery({ region: r, district: undefined, page: 1 })"
          >
            {{ t(`regions.${r}`) }}
          </button>
        </div>

        <form class="qa-search" role="search" @submit.prevent="submitSearch">
          <label class="sr-only" for="qa-search">{{ t('qa.searchLabel') }}</label>
          <input
            id="qa-search"
            v-model="searchInput"
            class="input"
            type="search"
            maxlength="60"
            :placeholder="t('qa.searchPlaceholder')"
          />
          <button type="submit" class="btn btn--secondary btn--sm">{{ t('common.search') }}</button>
        </form>

        <button
          type="button"
          class="btn btn--secondary btn--sm qa-filter-toggle"
          :aria-expanded="filtersOpen"
          @click="filtersOpen = !filtersOpen"
        >
          {{ t('qa.filters') }}
        </button>
      </div>

      <div class="qa-filters" :class="{ 'is-open': filtersOpen }" :aria-label="t('qa.filters')">
        <div class="qa-field">
          <label class="label" for="qa-district">{{ t('qa.district') }}</label>
          <select
            id="qa-district"
            class="select"
            :value="q.district"
            @change="setQuery({ district: ($event.target as HTMLSelectElement).value || undefined, page: 1 })"
          >
            <option value="">{{ t('qa.districtAll') }}</option>
            <option v-for="d in districtOptions" :key="d.code" :value="d.code">
              {{ locale === 'zh-TW' ? d.nameZhTw : d.nameZhCn }}
            </option>
          </select>
        </div>

        <div class="qa-field">
          <label class="label" for="qa-topic">{{ t('qa.topic') }}</label>
          <select
            id="qa-topic"
            class="select"
            :value="q.topic"
            @change="setQuery({ topic: (($event.target as HTMLSelectElement).value || undefined) as TopicCode | undefined, page: 1 })"
          >
            <option value="">{{ t('qa.topicAll') }}</option>
            <option v-for="tp in TOPICS" :key="tp.code" :value="tp.code">
              {{ locale === 'zh-TW' ? tp.nameZhTw : tp.nameZhCn }}
            </option>
          </select>
        </div>

        <div class="qa-field">
          <label class="label" for="qa-status">{{ t('qa.status') }}</label>
          <select
            id="qa-status"
            class="select"
            :value="q.status"
            @change="setQuery({ status: ($event.target as HTMLSelectElement).value, page: 1 })"
          >
            <option value="ALL">{{ t('common.all') }}</option>
            <option value="ANSWERED">{{ t('status.ANSWERED') }}</option>
            <option value="PUBLISHED">{{ t('status.PUBLISHED') }}</option>
          </select>
        </div>

        <div class="qa-field">
          <label class="label" for="qa-sort">{{ t('qa.sort') }}</label>
          <select
            id="qa-sort"
            class="select"
            :value="q.sort"
            @change="setQuery({ sort: ($event.target as HTMLSelectElement).value, page: 1 })"
          >
            <option value="latest">{{ t('qa.sortLatest') }}</option>
            <option value="hot">{{ t('qa.sortHot') }}</option>
          </select>
        </div>
      </div>

      <!-- 清单 -->
      <div class="qa-list">
        <SkeletonLines v-if="loading" :lines="4" />
        <EmptyState v-else-if="failed" :title="t('qa.loadFailed')">
          <button type="button" class="btn btn--secondary btn--sm" @click="load">{{ t('common.retry') }}</button>
        </EmptyState>
        <EmptyState v-else-if="items.length === 0" :title="t('qa.emptyTitle')" :body="t('qa.emptyBody')">
          <RouterLink :to="askTarget" class="btn btn--primary btn--sm">{{ t('qa.emptyCta') }}</RouterLink>
          <button type="button" class="btn btn--secondary btn--sm" @click="clearFilters">
            {{ t('common.reset') }}
          </button>
        </EmptyState>
        <template v-else>
          <p class="qa-count muted small">{{ t('common.totalItems', { count: total }) }}</p>
          <div class="hairline-list">
            <QuestionRow v-for="item in items" :key="item.id" :question="item" show-topic />
          </div>
        </template>
      </div>

      <nav v-if="!loading && !failed && totalPages > 1" class="qa-pager" aria-label="分页">
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          :disabled="q.page <= 1"
          @click="setQuery({ page: q.page - 1 })"
        >
          {{ t('common.prevPage') }}
        </button>
        <span class="mono small">{{ t('common.pageInfo', { page: q.page, total: totalPages }) }}</span>
        <button
          type="button"
          class="btn btn--secondary btn--sm"
          :disabled="q.page >= totalPages"
          @click="setQuery({ page: q.page + 1 })"
        >
          {{ t('common.nextPage') }}
        </button>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.qa-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-5) 0 var(--s-4);
}

.qa-tabs {
  display: inline-flex;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--c-surface);
}

.qa-tab {
  min-height: 40px;
  padding: 0 16px;
  border: 0;
  border-right: 1px solid var(--c-line);
  background: transparent;
  color: var(--c-ink);
  font-size: 15px;
}

.qa-tab:last-child {
  border-right: 0;
}

.qa-tab.is-active {
  background: var(--c-teal);
  color: var(--c-paper);
}

.qa-search {
  display: flex;
  gap: var(--s-2);
  flex: 1;
  min-width: 220px;
  max-width: 420px;
  margin-left: auto;
}

.qa-filter-toggle {
  display: none;
}

.qa-filters {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--s-3);
  padding-bottom: var(--s-4);
  border-bottom: 1px solid var(--c-line);
}

.qa-filters .select {
  min-height: 40px;
  padding: 6px 10px;
  font-size: 15px;
}

.qa-list {
  padding: var(--s-4) 0 var(--s-6);
  min-height: 240px;
}

.qa-count {
  margin-bottom: var(--s-2);
}

.qa-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-4);
  padding-bottom: var(--s-7);
}

@media (max-width: 860px) {
  .qa-filters {
    grid-template-columns: 1fr 1fr;
  }

  .qa-filter-toggle {
    display: inline-flex;
  }

  .qa-filters:not(.is-open) {
    display: none;
  }

  .qa-search {
    order: 3;
    max-width: none;
    flex-basis: 100%;
    margin-left: 0;
  }
}

@media (max-width: 480px) {
  .qa-filters {
    grid-template-columns: 1fr;
  }
}
</style>
