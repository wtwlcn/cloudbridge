<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { QuestionDetailDto } from '@yunqiao/shared';
import { fetchQuestion } from '@/api';
import { ApiError } from '@/api/http';
import EmptyState from '@/components/EmptyState.vue';
import QuestionRow from '@/components/QuestionRow.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useToastStore } from '@/stores/toast';
import { districtName } from '@/utils/district';
import { formatDate, formatDateTime } from '@/utils/format';

const { t } = useI18n();
const { locale, path } = useLocalePath();
const route = useRoute();
const toast = useToastStore();

const question = ref<QuestionDetailDto | null>(null);
const loading = ref(true);
const notFound = ref(false);
const failed = ref(false);
const showOriginal = ref(false);

const id = computed(() => String(route.params.id ?? ''));

const displayTitle = computed(() => {
  if (!question.value) return '';
  return showOriginal.value ? question.value.originalTitle : question.value.title;
});

const displayContent = computed(() => {
  if (!question.value) return '';
  return showOriginal.value ? question.value.originalContent : question.value.content;
});

async function load() {
  loading.value = true;
  notFound.value = false;
  failed.value = false;
  showOriginal.value = false;
  try {
    question.value = await fetchQuestion(id.value, locale.value);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound.value = true;
    else failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch([id, locale], load);

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast.push(t('common.copied'));
  } catch {
    toast.push(t('common.copyLink'));
  }
}

const askLink = computed(() => {
  if (!question.value) return path('/ask');
  return { path: path('/ask'), query: { topic: question.value.topic } };
});
</script>

<template>
  <div class="container qd">
    <nav class="qd__crumbs small muted" aria-label="面包屑">
      <RouterLink :to="path('/qa')">{{ t('qa.title') }}</RouterLink>
      <template v-if="question">
        <span aria-hidden="true">/</span>
        <RouterLink :to="{ path: path('/qa'), query: { district: question.districtCode } }">
          {{ districtName(question.districtCode, locale) }}
        </RouterLink>
      </template>
      <span aria-hidden="true">/</span>
      <span>{{ t('question.detailCrumb') }}</span>
    </nav>

    <SkeletonLines v-if="loading" :lines="5" />

    <EmptyState v-else-if="notFound" :title="t('question.notFoundTitle')" :body="t('question.notFoundBody')">
      <RouterLink :to="path('/qa')" class="btn btn--primary btn--sm">{{ t('question.backToQa') }}</RouterLink>
    </EmptyState>

    <EmptyState v-else-if="failed || !question" :title="t('common.loadFailed')">
      <button type="button" class="btn btn--secondary btn--sm" @click="load">{{ t('common.retry') }}</button>
    </EmptyState>

    <template v-else>
      <div class="qd__grid">
        <article class="qd__main">
          <div class="qd__stamps">
            <StatusBadge :status="question.status" />
            <span class="stamp">{{ t(`topics.${question.topic}`) }}</span>
            <span class="stamp">{{ t(`regions.${question.region}`) }} · {{ districtName(question.districtCode, locale) }}</span>
          </div>

          <h1 class="qd__title">{{ displayTitle }}</h1>

          <p class="qd__meta small muted">
            <span>{{ question.nickname ?? t('common.deletedUser') }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ t('question.askedOn', { date: formatDateTime(question.createdAt, locale) }) }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ t('question.views', { n: question.viewCount }) }}</span>
          </p>

          <p v-if="question.isConverted" class="notice qd__converted">
            {{ t('question.convertedNotice') }}
            <button type="button" class="btn btn--quiet btn--sm" @click="showOriginal = !showOriginal">
              {{ showOriginal ? t('question.showConverted') : t('question.showOriginal') }}
            </button>
          </p>

          <p class="qd__content">{{ displayContent }}</p>

          <p v-if="question.status === 'PENDING'" class="notice notice--info">
            <strong>{{ t('question.pendingTitle') }}</strong> — {{ t('question.pendingBody') }}
          </p>
          <p v-else-if="question.status === 'REJECTED'" class="notice qd__rejected">
            <strong>{{ t('question.rejectedTitle') }}</strong>
            <template v-if="question.rejectReason">
              <br />{{ t('question.rejectedReason', { reason: question.rejectReason }) }}
            </template>
          </p>

          <section class="qd__answers" :aria-label="t('question.answersTitle')">
            <h2 class="qd__h2">{{ t('question.answersTitle') }}</h2>

            <div v-if="question.answers.length === 0 && question.status === 'PUBLISHED'" class="qd__waiting">
              <h3>{{ t('question.waitingTitle') }}</h3>
              <p class="muted">{{ t('question.waitingBody') }}</p>
            </div>

            <article v-for="a in question.answers" :key="a.id" class="answer">
              <header class="answer__head">
                <span class="stamp stamp--answered">{{ t('question.officialBadge') }}</span>
                <span class="answer__author">{{ a.authorName }} · {{ a.authorTitle }}</span>
                <time class="answer__time small muted" :datetime="a.createdAt">{{ formatDate(a.createdAt, locale) }}</time>
              </header>
              <!-- 内容由服务端 marked 渲染并经 sanitize-html 白名单清洗 -->
              <div class="markdown-body answer__body" v-html="a.contentHtml" />
              <p v-if="a.isConverted" class="small muted answer__conv">{{ t('question.convertedNotice') }}</p>
            </article>
          </section>
        </article>

        <aside class="qd__side">
          <div class="side-card">
            <h2 class="side-card__title">{{ t('question.stillHaveQuestion') }}</h2>
            <RouterLink :to="askLink" class="btn btn--primary btn-block">{{ t('nav.ask') }}</RouterLink>
          </div>

          <div v-if="question.related.length > 0" class="side-card">
            <h2 class="side-card__title">{{ t('question.relatedTitle') }}</h2>
            <div class="hairline-list">
              <QuestionRow v-for="r in question.related" :key="r.id" :question="r" />
            </div>
          </div>

          <button type="button" class="btn btn--secondary btn-block" @click="copyLink">
            {{ t('question.shareLink') }}
          </button>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.qd {
  padding-top: var(--s-5);
  padding-bottom: var(--s-8);
}

.qd__crumbs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-bottom: var(--s-5);
}

.qd__crumbs a {
  color: var(--c-muted);
}

.qd__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: var(--s-7);
  align-items: start;
}

.qd__stamps {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-bottom: var(--s-4);
}

.qd__title {
  font-size: clamp(26px, 3.4vw, 36px);
  overflow-wrap: anywhere;
}

.qd__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin: var(--s-3) 0 var(--s-5);
}

.qd__converted {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-2);
  margin-bottom: var(--s-4);
}

.qd__content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 17px;
  line-height: 1.8;
}

.qd__rejected {
  border-left-color: var(--c-danger);
}

.qd__answers {
  margin-top: var(--s-7);
}

.qd__h2 {
  font-size: 22px;
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--c-line);
  margin-bottom: var(--s-5);
}

.qd__waiting {
  border: 1px dashed var(--c-line);
  border-radius: var(--radius-panel);
  padding: var(--s-5);
  background: var(--c-surface);
}

.qd__waiting h3 {
  font-size: 18px;
  margin-bottom: var(--s-2);
}

.answer {
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
  padding: var(--s-5);
  margin-bottom: var(--s-4);
}

.answer__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-3);
  margin-bottom: var(--s-4);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--c-line);
}

.answer__author {
  font-size: 14px;
}

.answer__time {
  margin-left: auto;
}

.answer__conv {
  margin-top: var(--s-3);
}

.qd__side {
  display: flex;
  flex-direction: column;
  gap: var(--s-5);
  position: sticky;
  top: 88px;
}

.side-card__title {
  font-size: 16px;
  margin-bottom: var(--s-3);
}

@media (max-width: 960px) {
  .qd__grid {
    grid-template-columns: 1fr;
    gap: var(--s-5);
  }

  .qd__side {
    position: static;
  }
}
</style>
