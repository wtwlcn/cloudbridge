<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { MyQuestionDto } from '@yunqiao/shared';
import { fetchMyQuestions } from '@/api';
import EmptyState from '@/components/EmptyState.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { districtName } from '@/utils/district';
import { formatDateTime } from '@/utils/format';

const { t } = useI18n();
const { locale, path } = useLocalePath();

const items = ref<MyQuestionDto[]>([]);
const total = ref(0);
const page = ref(1);
const status = ref<'ALL' | 'PENDING' | 'PUBLISHED' | 'ANSWERED' | 'REJECTED' | 'CLOSED'>('ALL');
const loading = ref(true);
const failed = ref(false);

const pageSize = 10;
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

const tabs: Array<{ key: typeof status.value; labelKey: string }> = [
  { key: 'ALL', labelKey: 'common.all' },
  { key: 'PENDING', labelKey: 'status.PENDING' },
  { key: 'PUBLISHED', labelKey: 'status.PUBLISHED' },
  { key: 'ANSWERED', labelKey: 'status.ANSWERED' },
  { key: 'REJECTED', labelKey: 'status.REJECTED' },
  { key: 'CLOSED', labelKey: 'status.CLOSED' },
];

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const res = await fetchMyQuestions({ status: status.value, page: page.value, pageSize }, locale.value);
    items.value = res.data.items;
    total.value = res.meta?.total ?? res.data.items.length;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch([status, page, locale], load);

function setStatus(next: typeof status.value) {
  status.value = next;
  page.value = 1;
}
</script>

<template>
  <div>
    <div class="page-head">
      <div class="container">
        <h1>{{ t('myQuestions.title') }}</h1>
        <p>{{ t('myQuestions.subtitle') }}</p>
      </div>
    </div>

    <div class="container mq">
      <div class="mq__tabs" role="group">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="choice"
          :aria-pressed="status === tab.key"
          @click="setStatus(tab.key)"
        >
          {{ t(tab.labelKey) }}
        </button>
      </div>

      <SkeletonLines v-if="loading" :lines="4" />
      <EmptyState v-else-if="failed" :title="t('myQuestions.loadFailed')">
        <button type="button" class="btn btn--secondary btn--sm" @click="load">{{ t('common.retry') }}</button>
      </EmptyState>
      <EmptyState v-else-if="items.length === 0" :title="t('myQuestions.emptyTitle')" :body="t('myQuestions.emptyBody')">
        <RouterLink :to="path('/ask')" class="btn btn--primary btn--sm">{{ t('myQuestions.askCta') }}</RouterLink>
      </EmptyState>
      <template v-else>
        <p class="small muted mq__count">{{ t('common.totalItems', { count: total }) }}</p>
        <div class="hairline-list">
          <div v-for="item in items" :key="item.id" class="mq__row">
            <div class="mq__main">
              <div class="mq__stamps">
                <StatusBadge :status="item.status" />
                <span class="stamp">{{ t(`topics.${item.topic}`) }}</span>
                <span class="stamp">{{ t(`regions.${item.region}`) }} · {{ districtName(item.districtCode, locale) }}</span>
              </div>
              <RouterLink :to="path(`/qa/${item.id}`)" class="mq__title">{{ item.title }}</RouterLink>
              <p v-if="item.status === 'REJECTED' && item.rejectReason" class="error-text mq__reason">
                {{ t('myQuestions.rejectedReason', { reason: item.rejectReason }) }}
              </p>
            </div>
            <div class="mq__side">
              <span class="small muted">{{ formatDateTime(item.createdAt, locale) }}</span>
              <RouterLink :to="path(`/qa/${item.id}`)" class="btn btn--secondary btn--sm">
                {{ t('myQuestions.viewDetail') }}
              </RouterLink>
            </div>
          </div>
        </div>
      </template>

      <nav v-if="!loading && !failed && totalPages > 1" class="mq__pager" aria-label="分页">
        <button type="button" class="btn btn--secondary btn--sm" :disabled="page <= 1" @click="page -= 1">
          {{ t('common.prevPage') }}
        </button>
        <span class="mono small">{{ t('common.pageInfo', { page, total: totalPages }) }}</span>
        <button type="button" class="btn btn--secondary btn--sm" :disabled="page >= totalPages" @click="page += 1">
          {{ t('common.nextPage') }}
        </button>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.mq {
  padding-top: var(--s-5);
  padding-bottom: var(--s-8);
}

.mq__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-bottom: var(--s-5);
}

.mq__count {
  margin-bottom: var(--s-2);
}

.mq__row {
  display: flex;
  justify-content: space-between;
  gap: var(--s-4);
  padding: var(--s-4) var(--s-2);
  border-bottom: 1px solid var(--c-line);
}

.mq__stamps {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-bottom: var(--s-2);
}

.mq__title {
  display: inline-block;
  font-size: 17px;
  color: var(--c-ink);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.mq__title:hover {
  color: var(--c-teal);
  text-decoration: underline;
}

.mq__reason {
  margin-top: var(--s-2);
}

.mq__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--s-2);
  flex-shrink: 0;
}

.mq__pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-4);
  margin-top: var(--s-6);
}

@media (max-width: 600px) {
  .mq__row {
    flex-direction: column;
  }

  .mq__side {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }
}
</style>
