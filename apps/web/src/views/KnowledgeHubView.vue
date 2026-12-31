<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ARTICLE_CATEGORIES, type ArticleCategory, type ArticleListItemDto } from '@yunqiao/shared';
import { fetchArticles } from '@/api';
import EmptyState from '@/components/EmptyState.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import { useLocalePath } from '@/composables/useLocalePath';

const { t } = useI18n();
const { locale, path } = useLocalePath();

const articles = ref<ArticleListItemDto[]>([]);
const loading = ref(true);
const failed = ref(false);
const category = ref<ArticleCategory | 'ALL'>('ALL');

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const query: Record<string, string | number> = { pageSize: 50 };
    if (category.value !== 'ALL') query.category = category.value;
    const res = await fetchArticles(query, locale.value);
    articles.value = res.data.items;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function pickCategory(next: ArticleCategory | 'ALL') {
  category.value = next;
  void load();
  if (typeof document !== 'undefined') {
    document.getElementById('hub-catalog')?.scrollIntoView({ block: 'start' });
  }
}

const showHistory = () => pickCategory('AVIATION');
const showCareer = () => pickCategory('CAREER');

onMounted(load);

const categoryTabs = computed(() => [
  { code: 'ALL' as const, label: t('knowledge.all') },
  ...ARTICLE_CATEGORIES.map((code) => ({ code, label: t(`articleCategories.${code}`) })),
]);
</script>

<template>
  <div class="hub">
    <div class="container">
      <header class="page-head hub-head">
        <p class="eyebrow">{{ t('knowledge.eyebrow') }}</p>
        <h1>{{ t('knowledge.title') }}</h1>
        <p class="hub-head__lead">{{ t('knowledge.lead') }}</p>
      </header>

      <div class="hub-top">
        <!-- 3D 主展台 -->
        <RouterLink :to="path('/knowledge/aircraft')" class="showcase">
          <div class="showcase__stage" aria-hidden="true">
            <svg class="showcase__svg" viewBox="0 0 480 300" role="presentation">
              <g fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
                <!-- 参考网格刻度 -->
                <g stroke="var(--c-line)" stroke-width="1">
                  <path d="M24 20v260M456 20v260M24 150h432" stroke-dasharray="3 5" />
                </g>
                <!-- 机身 -->
                <path
                  d="M64 150c0-9 18-13 34-13h258c34 0 62 5 62 13s-28 13-62 13H98c-16 0-34-4-34-13Z"
                  fill="var(--c-surface)"
                  stroke="var(--c-ink)"
                  stroke-width="1.6"
                />
                <!-- 驾驶舱窗 -->
                <path d="M396 141c8 2 13 5 13 9s-5 7-13 9" stroke="var(--c-teal)" stroke-width="1.4" />
                <!-- 主翼 -->
                <path
                  d="M286 139 196 60h-44l72 79Z"
                  fill="var(--c-surface)"
                  stroke="var(--c-ink)"
                  stroke-width="1.6"
                />
                <path
                  d="M286 161 196 240h-44l72-79Z"
                  fill="var(--c-surface)"
                  stroke="var(--c-ink)"
                  stroke-width="1.6"
                />
                <!-- 平尾 -->
                <path d="M112 141 66 112H48l34 29Z" fill="var(--c-surface)" stroke="var(--c-ink)" stroke-width="1.4" />
                <path d="M112 159 66 188H48l34-29Z" fill="var(--c-surface)" stroke="var(--c-ink)" stroke-width="1.4" />
                <!-- 垂尾（俯视投影） -->
                <path d="M128 145h-70l-6 5 6 5h70Z" fill="var(--c-teal)" stroke="var(--c-teal)" stroke-width="1.2" />
                <!-- 发动机 -->
                <rect x="226" y="96" width="14" height="30" rx="6" fill="var(--c-paper)" stroke="var(--c-ink)" stroke-width="1.4" />
                <rect x="226" y="174" width="14" height="30" rx="6" fill="var(--c-paper)" stroke="var(--c-ink)" stroke-width="1.4" />
                <!-- 翼尖小翼 -->
                <path d="M152 60h-6v10M152 240h-6v-10" stroke="var(--c-signal)" stroke-width="1.6" />
              </g>
              <!-- 标注 -->
              <g fill="var(--c-muted)" font-size="11" font-family="var(--font-mono)">
                <text x="330" y="116">机身</text>
                <text x="408" y="190">驾驶舱</text>
                <text x="106" y="48">机翼</text>
                <text x="262" y="84">发动机</text>
                <text x="28" y="100">尾翼</text>
              </g>
              <g stroke="var(--c-muted)" stroke-width="0.8">
                <path d="M338 120v14" />
                <path d="M416 178 404 162" />
                <path d="M126 52 178 72" />
                <path d="M270 88 242 98" />
                <path d="M44 104 70 122" />
                <path d="M382 256h76M382 250v12M458 250v12" />
              </g>
              <text x="396" y="274" fill="var(--c-muted)" font-size="11" font-family="var(--font-mono)">TOP VIEW</text>
            </svg>
          </div>
          <div class="showcase__body">
            <p class="mono showcase__tag">{{ t('knowledge.entry3dTag') }}</p>
            <h2 class="showcase__title">{{ t('knowledge.aircraft.title') }}</h2>
            <p class="showcase__desc">{{ t('knowledge.hubShowcaseBody') }}</p>
            <span class="showcase__cta">{{ t('knowledge.enter3d') }}</span>
          </div>
        </RouterLink>

        <!-- 文章目录 -->
        <aside id="hub-catalog" class="catalog" aria-labelledby="catalog-title">
          <div class="catalog__head">
            <h2 id="catalog-title">{{ t('knowledge.catalogTitle') }}</h2>
            <span class="mono catalog__count">{{ t('knowledge.catalogCount', { n: articles.length }) }}</span>
          </div>

          <div class="catalog__tabs" role="tablist" :aria-label="t('knowledge.catalogTitle')">
            <button
              v-for="tab in categoryTabs"
              :key="tab.code"
              type="button"
              role="tab"
              class="catalog__tab"
              :aria-selected="category === tab.code"
              :class="{ 'is-active': category === tab.code }"
              @click="category = tab.code; load()"
            >
              {{ tab.label }}
            </button>
          </div>

          <SkeletonLines v-if="loading" :lines="4" />
          <div v-else-if="failed" class="catalog__state">
            <EmptyState :title="t('common.loadFailed')">
              <button type="button" class="btn btn--secondary btn--sm" @click="load">{{ t('common.retry') }}</button>
            </EmptyState>
          </div>
          <div v-else-if="articles.length === 0" class="catalog__state">
            <EmptyState :title="t('knowledge.articlesEmptyTitle')" :body="t('knowledge.articlesEmptyBody')" />
          </div>
          <div v-else class="hairline-list catalog__list">
            <RouterLink
              v-for="article in articles"
              :key="article.slug"
              :to="path(`/knowledge/${article.slug}`)"
              class="list-row article-row"
            >
              <span class="article-row__main">
                <span class="article-row__title">{{ article.title }}</span>
                <span class="article-row__excerpt">{{ article.excerpt }}</span>
                <span class="article-row__meta">
                  <span>{{ t(`articleCategories.${article.category}`) }}</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ t('knowledge.articleReadTime', { n: article.readingMinutes }) }}</span>
                </span>
              </span>
            </RouterLink>
          </div>
        </aside>
      </div>

      <!-- 更多互动与专题：编号 + 细线 -->
      <section class="entries" aria-labelledby="entries-title">
        <div class="section__head">
          <h2 id="entries-title">{{ t('knowledge.moreInteractTitle') }}</h2>
        </div>
        <ol class="entries__list">
          <li class="entries__row">
            <RouterLink :to="path('/knowledge/principles')" class="entries__link">
              <span class="entries__num mono">01</span>
              <span class="entries__text">
                <span class="entries__title">{{ t('knowledge.principles.title') }}</span>
                <span class="entries__body">{{ t('knowledge.entryPrinciplesBody') }}</span>
              </span>
              <span class="entries__kind">{{ t('knowledge.entryInteract') }}</span>
              <span class="entries__go" aria-hidden="true">→</span>
            </RouterLink>
          </li>
          <li class="entries__row">
            <RouterLink :to="path('/knowledge/cockpit')" class="entries__link">
              <span class="entries__num mono">02</span>
              <span class="entries__text">
                <span class="entries__title">{{ t('knowledge.cockpit.title') }}</span>
                <span class="entries__body">{{ t('knowledge.entryCockpitBody') }}</span>
              </span>
              <span class="entries__kind">{{ t('knowledge.entryInteract') }}</span>
              <span class="entries__go" aria-hidden="true">→</span>
            </RouterLink>
          </li>
          <li class="entries__row">
            <button type="button" class="entries__link" @click="showHistory">
              <span class="entries__num mono">03</span>
              <span class="entries__text">
                <span class="entries__title">{{ t('knowledge.entryHistoryTitle') }}</span>
                <span class="entries__body">{{ t('knowledge.entryHistoryBody') }}</span>
              </span>
              <span class="entries__kind">{{ t('knowledge.entryRead') }}</span>
              <span class="entries__go" aria-hidden="true">→</span>
            </button>
          </li>
          <li class="entries__row">
            <button type="button" class="entries__link" @click="showCareer">
              <span class="entries__num mono">04</span>
              <span class="entries__text">
                <span class="entries__title">{{ t('knowledge.entryCareerTitle') }}</span>
                <span class="entries__body">{{ t('knowledge.entryCareerBody') }}</span>
              </span>
              <span class="entries__kind">{{ t('knowledge.entryRead') }}</span>
              <span class="entries__go" aria-hidden="true">→</span>
            </button>
          </li>
        </ol>
      </section>

      <section class="hub-cta">
        <div>
          <h2>{{ t('knowledge.ctaTitle') }}</h2>
          <p>{{ t('knowledge.ctaBody') }}</p>
        </div>
        <RouterLink :to="path('/ask')" class="btn btn--primary">{{ t('knowledge.ctaAsk') }}</RouterLink>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hub {
  padding-bottom: var(--s-7);
}

.hub-head {
  padding-bottom: var(--s-5);
}

.hub-head__lead {
  font-family: var(--font-display);
  font-size: 20px;
}

.hub-top {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: var(--s-6);
  align-items: start;
}

.showcase {
  display: block;
  text-decoration: none;
  color: inherit;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
  overflow: hidden;
  transition: border-color var(--dur) var(--ease), transform var(--dur) var(--ease);
}

.showcase:hover {
  border-color: var(--c-teal);
  transform: translateY(-2px);
}

.showcase__stage {
  background: var(--c-paper);
  border-bottom: 1px solid var(--c-line);
  padding: var(--s-4);
}

.showcase__svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 340px;
  color: var(--c-ink);
}

.showcase__body {
  padding: var(--s-5);
}

.showcase__tag {
  font-size: 12px;
  color: var(--c-signal);
  letter-spacing: 0.04em;
}

.showcase__title {
  margin-top: var(--s-2);
  font-size: 26px;
}

.showcase__desc {
  margin-top: var(--s-3);
  color: var(--c-muted);
  max-width: 34em;
}

.showcase__cta {
  display: inline-block;
  margin-top: var(--s-4);
  color: var(--c-teal);
  font-weight: 600;
}

.showcase:hover .showcase__cta {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.catalog__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--s-3);
}

.catalog__head h2 {
  font-size: 20px;
}

.catalog__count {
  font-size: 13px;
  color: var(--c-muted);
}

.catalog__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin: var(--s-3) 0 var(--s-2);
}

.catalog__tab {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--c-ink);
  font-size: 13px;
}

.catalog__tab:hover {
  border-color: var(--c-teal);
}

.catalog__tab.is-active {
  background: var(--c-teal);
  border-color: var(--c-teal);
  color: var(--c-paper);
}

.catalog__list {
  border-top: 1px solid var(--c-line);
}

.catalog__state {
  border: 1px dashed var(--c-line);
  border-radius: var(--radius);
  margin-top: var(--s-3);
}

.article-row {
  display: flex;
  align-items: flex-start;
  padding: var(--s-3) 0;
  border-bottom: 1px solid var(--c-line);
  text-decoration: none;
  color: inherit;
}

.article-row__main {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.article-row__title {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--c-ink);
}

.article-row:hover .article-row__title {
  color: var(--c-teal);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.article-row__excerpt {
  font-size: 13px;
  color: var(--c-muted);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.article-row__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  font-size: 12px;
  color: var(--c-muted);
}

.entries {
  margin-top: var(--s-7);
}

.entries__list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--c-line);
}

.entries__row {
  border-bottom: 1px solid var(--c-line);
}

.entries__link {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto 24px;
  align-items: center;
  gap: var(--s-4);
  width: 100%;
  padding: var(--s-4) 0;
  border: 0;
  background: transparent;
  text-align: left;
  text-decoration: none;
  color: inherit;
}

.entries__link:hover {
  background: var(--c-surface);
}

.entries__num {
  font-size: 13px;
  color: var(--c-muted);
}

.entries__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.entries__title {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 600;
}

.entries__body {
  font-size: 14px;
  color: var(--c-muted);
}

.entries__kind {
  font-size: 12px;
  color: var(--c-signal);
  white-space: nowrap;
}

.entries__go {
  color: var(--c-teal);
  font-size: 16px;
}

.hub-cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-5);
  margin-top: var(--s-7);
  padding-top: var(--s-5);
  border-top: 1px solid var(--c-line);
}

.hub-cta h2 {
  font-size: 22px;
}

.hub-cta p {
  margin-top: var(--s-2);
  color: var(--c-muted);
}

@media (max-width: 960px) {
  .hub-top {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .entries__link {
    grid-template-columns: 32px minmax(0, 1fr) 16px;
    gap: var(--s-3);
  }

  .entries__kind {
    display: none;
  }

  .hub-cta {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
