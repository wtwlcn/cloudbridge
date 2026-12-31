<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ArticleListItemDto, QuestionListItemDto } from '@yunqiao/shared';
import { fetchArticles, fetchQuestions } from '@/api';
import EmptyState from '@/components/EmptyState.vue';
import MiniMapSvg from '@/components/MiniMapSvg.vue';
import QuestionRow from '@/components/QuestionRow.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useStatsStream } from '@/composables/useStatsStream';
import { useAuthStore } from '@/stores/auth';
import { useBootstrapStore } from '@/stores/bootstrap';
import { formatTime } from '@/utils/format';

const { t } = useI18n();
const { locale, path } = useLocalePath();
const boot = useBootstrapStore();
const auth = useAuthStore();
const { status: streamStatus } = useStatsStream();

const latest = ref<QuestionListItemDto[]>([]);
const latestLoading = ref(true);
const latestError = ref(false);

const articles = ref<ArticleListItemDto[]>([]);
const articlesLoading = ref(true);
const articlesError = ref(false);

async function loadArticles() {
  articlesLoading.value = true;
  articlesError.value = false;
  try {
    const res = await fetchArticles({ pageSize: 4 }, locale.value);
    articles.value = res.data.items;
  } catch {
    articlesError.value = true;
  } finally {
    articlesLoading.value = false;
  }
}

const stats = computed(() => boot.stats);
const updatedText = computed(() => formatTime(stats.value.updatedAt, locale.value));
const askTarget = computed(() =>
  auth.isLoggedIn
    ? path('/ask')
    : { path: path('/login'), query: { redirect: path('/ask') } },
);

async function loadLatest() {
  latestLoading.value = true;
  latestError.value = false;
  try {
    const res = await fetchQuestions({ pageSize: 3, sort: 'latest' }, locale.value);
    latest.value = res.data.items;
  } catch {
    latestError.value = true;
  } finally {
    latestLoading.value = false;
  }
}

onMounted(() => {
  void loadLatest();
  void loadArticles();
});
</script>

<template>
  <div class="home">
    <!-- Hero：左文右真实双城地图 -->
    <section class="hero">
      <div class="container hero__grid">
        <div class="hero__copy">
          <p class="eyebrow">{{ t('home.eyebrow') }}</p>
          <h1 class="hero__title">{{ t('home.title') }}</h1>
          <p class="hero__sub">{{ t('home.subtitle') }}</p>
          <div class="hero__actions">
            <RouterLink :to="askTarget" class="btn btn--primary">{{ t('home.ctaAsk') }}</RouterLink>
            <RouterLink :to="path('/qa')" class="btn btn--secondary">{{ t('home.ctaBrowse') }}</RouterLink>
          </div>
        </div>

        <div class="hero__map" aria-hidden="false">
          <RouterLink :to="path('/map')" class="hero-map" :aria-label="t('home.mapOpen')">
            <div class="hero-map__city hero-map__city--gd">
              <div class="hero-map__head">
                <span>{{ t('map.gd') }}</span>
                <span class="mono hero-map__total">{{ stats.byRegion.GD }}</span>
              </div>
              <MiniMapSvg region="GD" :counts="stats.districts" :height="150" />
            </div>
            <div class="hero-map__city">
              <div class="hero-map__head">
                <span>{{ t('map.hk') }}</span>
                <span class="mono hero-map__total">{{ stats.byRegion.HK }}</span>
              </div>
              <MiniMapSvg region="HK" :counts="stats.districts" :height="150" />
            </div>
            <div class="hero-map__city hero-map__city--mo">
              <div class="hero-map__head">
                <span>{{ t('map.mo') }}</span>
                <span class="mono hero-map__total">{{ stats.byRegion.MO }}</span>
              </div>
              <MiniMapSvg region="MO" :counts="stats.districts" :height="150" />
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- 实时数据条：一行四个数字 -->
    <section class="statbar" aria-live="polite">
      <div class="container statbar__inner">
        <div class="statbar__item">
          <span class="statbar__label">{{ t('home.statsTotal') }}</span>
          <span class="statbar__num mono">{{ stats.total }}</span>
        </div>
        <div class="statbar__item">
          <span class="statbar__label">{{ t('home.statsAnswered') }}</span>
          <span class="statbar__num mono">{{ stats.answered }}</span>
        </div>
        <div class="statbar__item">
          <span class="statbar__label">{{ t('home.statsToday') }}</span>
          <span class="statbar__num mono">{{ stats.today }}</span>
        </div>
        <div class="statbar__item">
          <span class="statbar__label">{{ t('home.statsCovered') }}</span>
          <span class="statbar__num mono">{{ stats.coveredDistricts }}<span class="statbar__of">/{{ stats.mapDistrictTotal }}</span></span>
        </div>
        <p class="statbar__status" role="status">
          <template v-if="streamStatus === 'live'">
            {{ t('home.statsLive') }} · {{ t('home.statsUpdated', { time: updatedText }) }}
          </template>
          <template v-else-if="streamStatus === 'polling'">
            {{ t('home.statsReconnecting') }}
          </template>
          <template v-else>{{ t('common.loading') }}</template>
        </p>
      </div>
    </section>

    <!-- 大家都在问 -->
    <section class="section">
      <div class="container">
        <div class="section__head">
          <h2><span class="section__num">01</span>{{ t('home.latestTitle') }}</h2>
          <RouterLink :to="path('/qa')" class="section__more">{{ t('home.latestMore') }}</RouterLink>
        </div>

        <SkeletonLines v-if="latestLoading" :lines="3" />
        <div v-else-if="latestError" class="stack">
          <EmptyState :title="t('common.loadFailed')">
            <button type="button" class="btn btn--secondary btn--sm" @click="loadLatest">
              {{ t('common.retry') }}
            </button>
          </EmptyState>
        </div>
        <EmptyState
          v-else-if="latest.length === 0"
          :title="t('home.latestEmptyTitle')"
          :body="t('home.latestEmptyBody')"
        >
          <RouterLink :to="askTarget" class="btn btn--primary btn--sm">{{ t('home.ctaAsk') }}</RouterLink>
        </EmptyState>
        <div v-else class="hairline-list">
          <QuestionRow v-for="q in latest" :key="q.id" :question="q" />
        </div>
      </div>
    </section>

    <!-- 地图预览 -->
    <section class="section">
      <div class="container">
        <div class="section__head">
          <h2><span class="section__num">02</span>{{ t('home.mapTitle') }}</h2>
          <RouterLink :to="path('/map')" class="section__more">{{ t('home.mapOpen') }}</RouterLink>
        </div>
        <div class="map-preview">
          <div class="map-preview__city map-preview__city--gd">
            <div class="map-preview__head">
              <span>{{ t('map.gd') }} <span class="muted">· {{ t('map.gdNote') }}</span></span>
              <span class="mono">{{ stats.byRegion.GD }}</span>
            </div>
            <MiniMapSvg region="GD" :counts="stats.districts" :height="210" />
          </div>
          <div class="map-preview__city">
            <div class="map-preview__head">
              <span>{{ t('map.hk') }}</span>
              <span class="mono">{{ stats.byRegion.HK }}</span>
            </div>
            <MiniMapSvg region="HK" :counts="stats.districts" :height="188" />
          </div>
          <div class="map-preview__city map-preview__city--mo">
            <div class="map-preview__head">
              <span>{{ t('map.mo') }}</span>
              <span class="mono">{{ stats.byRegion.MO }}</span>
            </div>
            <MiniMapSvg region="MO" :counts="stats.districts" :height="188" />
          </div>
          <p v-if="stats.total === 0" class="map-preview__empty">{{ t('home.mapEmpty') }}</p>
        </div>
      </div>
    </section>

    <!-- 知识中心入口：3D 主展台 + 文章目录 -->
    <section class="section">
      <div class="container">
        <div class="section__head">
          <h2><span class="section__num">03</span>{{ t('home.knowledgeTitle') }}</h2>
          <RouterLink :to="path('/knowledge')" class="section__more">{{ t('home.knowledgeMore') }}</RouterLink>
        </div>
        <div class="knowledge-entry">
          <RouterLink :to="path('/knowledge/aircraft')" class="knowledge-entry__stage">
            <svg class="knowledge-entry__svg" viewBox="0 0 480 300" aria-hidden="true">
              <g fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
                <path d="M64 150c0-9 18-13 34-13h258c34 0 62 5 62 13s-28 13-62 13H98c-16 0-34-4-34-13Z" fill="var(--c-surface)" stroke-width="1.6" />
                <path d="M286 139 196 60h-44l72 79ZM286 161 196 240h-44l72-79Z" fill="var(--c-surface)" stroke-width="1.6" />
                <path d="M112 141 66 112H48l34 29ZM112 159 66 188H48l34-29Z" fill="var(--c-surface)" stroke-width="1.4" />
                <path d="M128 145h-70l-6 5 6 5h70Z" fill="var(--c-teal)" stroke="var(--c-teal)" stroke-width="1.2" />
                <rect x="226" y="96" width="14" height="30" rx="6" fill="var(--c-paper)" stroke-width="1.4" />
                <rect x="226" y="174" width="14" height="30" rx="6" fill="var(--c-paper)" stroke-width="1.4" />
                <path d="M396 141c8 2 13 5 13 9s-5 7-13 9" stroke="var(--c-teal)" stroke-width="1.4" />
                <path d="M24 150h432" stroke="var(--c-line)" stroke-dasharray="3 5" />
                <path d="M152 60h-6v10M152 240h-6v-10" stroke="var(--c-signal)" stroke-width="1.6" />
              </g>
            </svg>
            <div class="knowledge-entry__body">
              <p class="mono knowledge-entry__tag">{{ t('home.knowledgeTag') }}</p>
              <h3>{{ t('home.knowledgeShowcaseTitle') }}</h3>
              <p>{{ t('home.knowledgeShowcaseBody') }}</p>
              <span class="knowledge-entry__cta">{{ t('home.knowledgeShowcaseCta') }} →</span>
            </div>
          </RouterLink>

          <div class="knowledge-entry__list">
            <SkeletonLines v-if="articlesLoading" :lines="3" />
            <div v-else-if="articlesError" class="knowledge-entry__state">
              <EmptyState :title="t('common.loadFailed')">
                <button type="button" class="btn btn--secondary btn--sm" @click="loadArticles">
                  {{ t('common.retry') }}
                </button>
              </EmptyState>
            </div>
            <div v-else-if="articles.length === 0" class="knowledge-entry__state">
              <EmptyState :title="t('knowledge.articlesEmptyTitle')" :body="t('knowledge.articlesEmptyBody')" />
            </div>
            <template v-else>
              <RouterLink
                v-for="article in articles"
                :key="article.slug"
                :to="path(`/knowledge/${article.slug}`)"
                class="knowledge-entry__row"
              >
                <span class="knowledge-entry__row-meta">
                  {{ t(`articleCategories.${article.category}`) }} · {{ t('knowledge.articleReadTime', { n: article.readingMinutes }) }}
                </span>
                <span class="knowledge-entry__row-title">{{ article.title }}</span>
              </RouterLink>
              <RouterLink :to="path('/knowledge')" class="knowledge-entry__all">
                {{ t('home.knowledgeMore') }} →
              </RouterLink>
            </template>
          </div>
        </div>
      </div>
    </section>

    <!-- 怎么提问：四步编号 + 细线 -->
    <section class="section">
      <div class="container">
        <div class="section__head">
          <h2><span class="section__num">04</span>{{ t('home.stepsTitle') }}</h2>
        </div>
        <ol class="steps">
          <li class="steps__item">
            <span class="steps__num mono">1</span>
            <div>
              <h3 class="steps__title">{{ t('home.step1Title') }}</h3>
              <p class="steps__body">{{ t('home.step1Body') }}</p>
            </div>
          </li>
          <li class="steps__item">
            <span class="steps__num mono">2</span>
            <div>
              <h3 class="steps__title">{{ t('home.step2Title') }}</h3>
              <p class="steps__body">{{ t('home.step2Body') }}</p>
            </div>
          </li>
          <li class="steps__item">
            <span class="steps__num mono">3</span>
            <div>
              <h3 class="steps__title">{{ t('home.step3Title') }}</h3>
              <p class="steps__body">{{ t('home.step3Body') }}</p>
            </div>
          </li>
          <li class="steps__item">
            <span class="steps__num mono">4</span>
            <div>
              <h3 class="steps__title">{{ t('home.step4Title') }}</h3>
              <p class="steps__body">{{ t('home.step4Body') }}</p>
            </div>
          </li>
        </ol>
        <p class="notice">{{ t('ask.privacyHint') }}</p>
      </div>
    </section>

    <!-- 我们是谁 -->
    <section class="section">
      <div class="container">
        <div class="section__head">
          <h2><span class="section__num">05</span>{{ t('home.aboutTitle') }}</h2>
          <RouterLink :to="path('/about')" class="section__more">{{ t('home.aboutMore') }}</RouterLink>
        </div>
        <div class="about">
          <div>
            <p class="about__body">{{ t('home.aboutBody') }}</p>
            <p class="about__cities">{{ t('home.aboutCities') }}</p>
          </div>
          <div class="photo-slot" role="img" :aria-label="t('home.aboutPhotoNote')">
            <span>{{ t('home.aboutPhotoNote') }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  padding: var(--s-8) 0 var(--s-6);
  border-bottom: 1px solid var(--c-line);
}

.hero__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: var(--s-7);
  align-items: start;
}

.hero__title {
  max-width: 14em;
  animation: hero-in 420ms var(--ease) both;
}

.hero__sub {
  margin-top: var(--s-4);
  color: var(--c-muted);
  max-width: 34em;
  font-size: 17px;
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-3);
  margin-top: var(--s-6);
}

@keyframes hero-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hero-map {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: var(--s-3) var(--s-4);
  text-decoration: none;
  color: inherit;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
  padding: var(--s-4);
  transition: transform var(--dur) var(--ease);
}

.hero-map:hover {
  transform: translateY(-2px);
}

.hero-map__city--gd,
.map-preview__city--gd {
  grid-column: 1 / -1;
}

.hero-map__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 14px;
  color: var(--c-muted);
  margin-bottom: var(--s-2);
}

.hero-map__total {
  font-size: 18px;
  color: var(--c-ink);
}

.hero-map__note {
  margin-top: var(--s-2);
  font-size: 12px;
  color: var(--c-muted);
  text-align: right;
}

.statbar {
  border-bottom: 1px solid var(--c-line);
  background: var(--c-surface);
}

.statbar__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 0;
}

.statbar__item {
  display: flex;
  align-items: baseline;
  gap: var(--s-3);
  padding: var(--s-4) var(--s-5);
  border-right: 1px solid var(--c-line);
}

.statbar__item:first-child {
  padding-left: 0;
}

.statbar__label {
  font-size: 13px;
  color: var(--c-muted);
}

.statbar__num {
  font-size: 22px;
  font-weight: 600;
  color: var(--c-teal);
  transition: color var(--dur) var(--ease);
}

.statbar__of {
  font-size: 13px;
  font-weight: 400;
  color: var(--c-muted);
}

.statbar__status {
  margin-left: auto;
  align-self: center;
  font-size: 12px;
  color: var(--c-muted);
  padding: var(--s-2) 0 var(--s-2) var(--s-4);
}

.section__more {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 2px;
  font-size: 14px;
  white-space: nowrap;
}

.map-preview {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: var(--s-5);
  align-items: start;
}

.map-preview__city--gd {
  padding-bottom: var(--s-4);
  border-bottom: 1px solid var(--c-line);
}

.map-preview__head {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  color: var(--c-muted);
  margin-bottom: var(--s-2);
}

.map-preview__head .mono {
  color: var(--c-ink);
  font-size: 16px;
}

.map-preview__empty {
  grid-column: 1 / -1;
  color: var(--c-muted);
  font-size: 14px;
}

.steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  border-top: 1px solid var(--c-line);
}

.steps__item {
  display: flex;
  gap: var(--s-3);
  padding: var(--s-5) var(--s-4) var(--s-5) 0;
  border-right: 1px solid var(--c-line);
}

.steps__item:last-child {
  border-right: 0;
}

.steps__item + .steps__item {
  padding-left: var(--s-4);
}

.steps__num {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--c-muted);
}

.steps__title {
  font-size: 17px;
  margin-bottom: var(--s-2);
}

.steps__body {
  font-size: 14px;
  color: var(--c-muted);
  line-height: 1.7;
}

.home .notice {
  margin-top: var(--s-2);
}

.about {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: var(--s-6);
  align-items: start;
}

.about__body {
  max-width: 46em;
}

.about__cities {
  margin-top: var(--s-4);
  font-size: 14px;
  color: var(--c-muted);
}

.photo-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  border: 1px dashed var(--c-line);
  border-radius: var(--radius-panel);
  color: var(--c-muted);
  font-size: 13px;
  text-align: center;
  padding: var(--s-4);
  background: var(--c-surface);
}

.knowledge-entry {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: var(--s-6);
  align-items: stretch;
}

.knowledge-entry__stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
  gap: var(--s-4);
  align-items: center;
  padding: var(--s-4);
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
  text-decoration: none;
  color: inherit;
  transition: border-color var(--dur) var(--ease), transform var(--dur) var(--ease);
}

.knowledge-entry__stage:hover {
  border-color: var(--c-teal);
  transform: translateY(-2px);
}

.knowledge-entry__svg {
  display: block;
  width: 100%;
  height: auto;
  color: var(--c-ink);
}

.knowledge-entry__tag {
  font-size: 12px;
  color: var(--c-signal);
}

.knowledge-entry__body h3 {
  margin-top: var(--s-2);
  font-size: 22px;
}

.knowledge-entry__body p {
  margin-top: var(--s-2);
  font-size: 14px;
  color: var(--c-muted);
  line-height: 1.7;
}

.knowledge-entry__cta {
  display: inline-block;
  margin-top: var(--s-3);
  color: var(--c-teal);
  font-weight: 600;
  font-size: 14px;
}

.knowledge-entry__list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--c-line);
}

.knowledge-entry__row {
  display: grid;
  gap: 2px;
  padding: var(--s-3) 0;
  border-bottom: 1px solid var(--c-line);
  text-decoration: none;
  color: inherit;
}

.knowledge-entry__row-meta {
  font-size: 12px;
  color: var(--c-muted);
}

.knowledge-entry__row-title {
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.45;
}

.knowledge-entry__row:hover .knowledge-entry__row-title {
  color: var(--c-teal);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.knowledge-entry__all {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-size: 14px;
  color: var(--c-teal);
  text-decoration: none;
}

.knowledge-entry__all:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.knowledge-entry__state {
  border: 1px dashed var(--c-line);
  border-radius: var(--radius);
}

@media (max-width: 960px) {
  .knowledge-entry {
    grid-template-columns: 1fr;
  }

  .hero__grid {
    grid-template-columns: 1fr;
    gap: var(--s-6);
  }

  .steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .steps__item:nth-child(2) {
    border-right: 0;
  }

  .steps__item:nth-child(n + 3) {
    border-top: 1px solid var(--c-line);
  }

  .steps__item:nth-child(3) {
    padding-left: 0;
  }

  .about {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .knowledge-entry__stage {
    grid-template-columns: 1fr;
  }

  .hero {
    padding: var(--s-6) 0 var(--s-5);
  }

  .hero-map {
    grid-template-columns: 1fr 1fr;
    gap: var(--s-3);
    padding: var(--s-3);
  }

  .map-preview__city--gd {
    padding-bottom: var(--s-4);
  }

  .statbar__inner {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .statbar__item {
    padding: var(--s-3) var(--s-2);
    border-right: 0;
    border-bottom: 1px solid var(--c-line);
  }

  .statbar__item:nth-child(odd) {
    border-right: 1px solid var(--c-line);
    padding-left: 0;
  }

  .statbar__status {
    grid-column: 1 / -1;
    margin-left: 0;
    padding: var(--s-3) 0 var(--s-4);
  }

  .map-preview {
    grid-template-columns: 1fr;
  }

  .steps {
    grid-template-columns: 1fr;
  }

  .steps__item,
  .steps__item + .steps__item {
    padding: var(--s-4) 0;
    border-right: 0;
    border-bottom: 1px solid var(--c-line);
  }

  .steps__item:nth-child(n + 3) {
    border-top: 0;
  }
}
</style>
