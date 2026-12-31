<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ARTICLE_CATEGORY_TOPIC, type ArticleDetailDto } from '@yunqiao/shared';
import { fetchArticle } from '@/api';
import EmptyState from '@/components/EmptyState.vue';
import QuestionRow from '@/components/QuestionRow.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { formatDate } from '@/utils/format';

const route = useRoute();
const { t } = useI18n();
const { locale, path } = useLocalePath();

const article = ref<ArticleDetailDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const notFound = ref(false);

const slug = computed(() => String(route.params.slug ?? ''));

async function load() {
  loading.value = true;
  failed.value = false;
  notFound.value = false;
  article.value = null;
  try {
    article.value = await fetchArticle(slug.value, locale.value);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'NOT_FOUND') notFound.value = true;
    else failed.value = true;
  } finally {
    loading.value = false;
  }
}

watch([slug, locale], load, { immediate: true });

/** 给正文的 h2 加上锚点并生成目录；内容来自服务端已清洗的 Markdown 渲染结果。 */
const rendered = computed(() => {
  const html = article.value?.contentHtml ?? '';
  const toc: { id: string; text: string }[] = [];
  let index = 0;
  const body = html.replace(/<h2>(.*?)<\/h2>/g, (_match, inner: string) => {
    index += 1;
    const id = `sec-${index}`;
    toc.push({ id, text: inner.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { body, toc };
});

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const askTarget = computed(() => {
  if (!article.value) return { path: path('/ask') };
  const topic = ARTICLE_CATEGORY_TOPIC[article.value.category];
  return { path: path('/ask'), query: { topic } };
});
</script>

<template>
  <div class="article-page">
    <div class="container">
      <nav class="crumbs" :aria-label="t('knowledge.breadcrumb')">
        <RouterLink :to="path('/knowledge')" class="crumbs__link">{{ t('nav.knowledge') }}</RouterLink>
        <span aria-hidden="true">/</span>
        <span v-if="article">{{ t(`articleCategories.${article.category}`) }}</span>
      </nav>

      <SkeletonLines v-if="loading" :lines="5" />

      <EmptyState v-else-if="notFound" :title="t('knowledge.article.notFoundTitle')" :body="t('knowledge.article.notFoundBody')">
        <RouterLink :to="path('/knowledge')" class="btn btn--secondary btn--sm">{{ t('knowledge.article.back') }}</RouterLink>
      </EmptyState>

      <EmptyState v-else-if="failed" :title="t('common.loadFailed')">
        <button type="button" class="btn btn--secondary btn--sm" @click="load">{{ t('common.retry') }}</button>
      </EmptyState>

      <article v-else-if="article" class="article">
        <header class="article__head">
          <p class="eyebrow">{{ t(`articleCategories.${article.category}`) }}</p>
          <h1 class="article__title">{{ article.title }}</h1>
          <p v-if="article.excerpt" class="article__excerpt">{{ article.excerpt }}</p>
          <p class="article__meta mono">
            <span>{{ t('knowledge.articleReadTime', { n: article.readingMinutes }) }}</span>
            <span v-if="article.publishedAt" aria-hidden="true">·</span>
            <span v-if="article.publishedAt">{{ formatDate(article.publishedAt, locale) }}</span>
          </p>
        </header>

        <div class="article__layout">
          <div class="article__body" v-html="rendered.body"></div>

          <aside v-if="rendered.toc.length > 1" class="toc" :aria-label="t('knowledge.article.toc')">
            <p class="toc__title">{{ t('knowledge.article.toc') }}</p>
            <ol class="toc__list">
              <li v-for="item in rendered.toc" :key="item.id">
                <button type="button" class="toc__link" @click="scrollTo(item.id)">{{ item.text }}</button>
              </li>
            </ol>
          </aside>
        </div>

        <p class="article__source">{{ t('knowledge.article.sourceNote') }}</p>

        <section class="article__related" aria-labelledby="related-title">
          <div class="section__head">
            <h2 id="related-title">{{ t('knowledge.article.relatedTitle') }}</h2>
          </div>
          <div v-if="article.relatedQuestions.length > 0" class="hairline-list">
            <QuestionRow v-for="q in article.relatedQuestions" :key="q.id" :question="q" show-topic />
          </div>
          <p v-else class="article__related-empty">{{ t('knowledge.article.relatedEmpty') }}</p>
        </section>

        <section class="article__cta">
          <div>
            <h2>{{ t('knowledge.ctaTitle') }}</h2>
            <p>{{ t('knowledge.ctaBody') }}</p>
          </div>
          <div class="article__cta-actions">
            <RouterLink :to="askTarget" class="btn btn--primary">{{ t('knowledge.ctaAsk') }}</RouterLink>
            <RouterLink :to="path('/knowledge')" class="btn btn--secondary">{{ t('knowledge.article.back') }}</RouterLink>
          </div>
        </section>
      </article>
    </div>
  </div>
</template>

<style scoped>
.article-page {
  padding-bottom: var(--s-7);
}

.crumbs {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-4) 0 var(--s-5);
  font-size: 13px;
  color: var(--c-muted);
}

.crumbs__link {
  color: var(--c-teal);
  text-decoration: none;
  min-height: 32px;
  display: inline-flex;
  align-items: center;
}

.crumbs__link:hover {
  text-decoration: underline;
}

.article__head {
  padding-bottom: var(--s-5);
  border-bottom: 1px solid var(--c-line);
}

.article__title {
  max-width: 22em;
  font-size: clamp(28px, 4vw, 40px);
  line-height: 1.25;
  margin-top: var(--s-2);
}

.article__excerpt {
  margin-top: var(--s-4);
  max-width: 44em;
  font-size: 17px;
  color: var(--c-muted);
  line-height: 1.7;
}

.article__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
  margin-top: var(--s-4);
  font-size: 13px;
  color: var(--c-muted);
}

.article__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px;
  gap: var(--s-7);
  align-items: start;
  padding-top: var(--s-5);
}

.article__body {
  max-width: 68ch;
  font-size: 17px;
  line-height: 1.9;
  color: var(--c-ink);
}

.article__body :deep(p) {
  margin: 0 0 1.1em;
}

.article__body :deep(h2) {
  font-family: var(--font-display);
  font-size: 24px;
  line-height: 1.35;
  margin: 1.8em 0 0.7em;
  padding-top: 0.9em;
  border-top: 1px solid var(--c-line);
  scroll-margin-top: 88px;
}

.article__body :deep(h3) {
  font-size: 19px;
  margin: 1.4em 0 0.5em;
}

.article__body :deep(strong) {
  font-weight: 700;
  color: var(--c-ink);
}

.article__body :deep(ul),
.article__body :deep(ol) {
  margin: 0 0 1.1em;
  padding-left: 1.4em;
}

.article__body :deep(li) {
  margin-bottom: 0.45em;
}

.article__body :deep(li::marker) {
  color: var(--c-muted);
  font-family: var(--font-mono);
  font-size: 0.9em;
}

.article__body :deep(a) {
  color: var(--c-teal);
  text-underline-offset: 3px;
}

.article__body :deep(blockquote) {
  margin: 1.2em 0;
  padding: 0.2em 0 0.2em 1em;
  border-left: 2px solid var(--c-signal);
  color: var(--c-muted);
}

.article__body :deep(code) {
  font-family: var(--font-mono);
  font-size: 0.9em;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: 2px;
  padding: 0.05em 0.3em;
}

.article__body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 1.2em 0;
  font-size: 15px;
}

.article__body :deep(th),
.article__body :deep(td) {
  border-bottom: 1px solid var(--c-line);
  padding: 8px 10px;
  text-align: left;
}

.toc {
  position: sticky;
  top: 88px;
  border-left: 1px solid var(--c-line);
  padding-left: var(--s-4);
}

.toc__title {
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--c-muted);
  margin-bottom: var(--s-2);
}

.toc__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;
}

.toc__link {
  display: block;
  width: 100%;
  text-align: left;
  padding: 6px 0;
  border: 0;
  background: transparent;
  color: var(--c-muted);
  font-size: 13px;
  line-height: 1.5;
}

.toc__link:hover {
  color: var(--c-teal);
  text-decoration: underline;
}

.article__source {
  margin-top: var(--s-5);
  padding-top: var(--s-4);
  border-top: 1px solid var(--c-line);
  font-size: 13px;
  color: var(--c-muted);
  max-width: 68ch;
}

.article__related {
  margin-top: var(--s-7);
}

.article__related-empty {
  color: var(--c-muted);
  font-size: 14px;
}

.article__cta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s-5);
  margin-top: var(--s-7);
  padding-top: var(--s-5);
  border-top: 1px solid var(--c-line);
}

.article__cta h2 {
  font-size: 22px;
}

.article__cta p {
  margin-top: var(--s-2);
  color: var(--c-muted);
}

.article__cta-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-3);
}

@media (max-width: 960px) {
  .article__layout {
    grid-template-columns: 1fr;
  }

  .toc {
    display: none;
  }
}

@media (max-width: 600px) {
  .article__body {
    font-size: 16px;
    line-height: 1.85;
  }

  .article__cta {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
