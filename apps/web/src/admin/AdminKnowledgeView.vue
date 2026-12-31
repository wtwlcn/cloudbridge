<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ARTICLE_CATEGORIES, type AdminArticleDto, type ArticleCategory } from '@yunqiao/shared';
import {
  adminCreateArticle,
  adminDeleteArticle,
  adminKnowledge,
  adminPatchArticle,
} from '@/api';
import { useToastStore } from '@/stores/toast';

const CATEGORY_LABELS: Record<string, string> = {
  SPACE: '航天与太空',
  AVIATION: '航空时光机',
  CAREER: '升学与职业',
  BAY_AREA: '湾区航空',
};

const toast = useToastStore();

const items = ref<AdminArticleDto[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const loading = ref(true);
const failed = ref(false);
const statusFilter = ref('ALL');
const categoryFilter = ref('');
const keyword = ref('');

interface ArticleForm {
  id: string | null;
  slug: string;
  category: ArticleCategory;
  status: 'DRAFT' | 'PUBLISHED';
  sortOrder: number;
  titleZhCn: string;
  titleZhTw: string;
  excerptZhCn: string;
  excerptZhTw: string;
  contentZhCn: string;
  contentZhTw: string;
  coverUrl: string;
}

function emptyForm(): ArticleForm {
  return {
    id: null,
    slug: '',
    category: 'SPACE',
    status: 'DRAFT',
    sortOrder: 0,
    titleZhCn: '',
    titleZhTw: '',
    excerptZhCn: '',
    excerptZhTw: '',
    contentZhCn: '',
    contentZhTw: '',
    coverUrl: '',
  };
}

const editing = ref(false);
const saving = ref(false);
const formError = ref<string | null>(null);
const form = reactive<ArticleForm>(emptyForm());

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const res = await adminKnowledge({
      status: statusFilter.value === 'ALL' ? undefined : statusFilter.value,
      category: categoryFilter.value || undefined,
      q: keyword.value.trim() || undefined,
      page: page.value,
      pageSize,
    });
    items.value = res.data.items;
    total.value = res.meta?.total ?? res.data.items.length;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch([statusFilter, categoryFilter, page], load);

function search() {
  page.value = 1;
  void load();
}

function openCreate() {
  Object.assign(form, emptyForm());
  formError.value = null;
  editing.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openEdit(row: AdminArticleDto) {
  Object.assign(form, {
    id: row.id,
    slug: row.slug,
    category: row.category,
    status: row.status,
    sortOrder: row.sortOrder,
    titleZhCn: row.titleZhCn,
    titleZhTw: row.titleZhTw,
    excerptZhCn: row.excerptZhCn,
    excerptZhTw: row.excerptZhTw,
    contentZhCn: row.contentZhCn,
    contentZhTw: row.contentZhTw,
    coverUrl: row.coverUrl,
  });
  formError.value = null;
  editing.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeEditor() {
  editing.value = false;
  formError.value = null;
}

function validate(): string | null {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
    return 'slug 只能用小写字母、数字和连字符（如 why-planes-can-fly）';
  }
  if (form.titleZhCn.trim().length < 2 || form.titleZhTw.trim().length < 2) return '简体与繁体标题都要填写';
  if (form.contentZhCn.trim().length < 50 || form.contentZhTw.trim().length < 50) {
    return '简体与繁体正文都至少 50 字';
  }
  if (form.excerptZhCn.trim().length > 200 || form.excerptZhTw.trim().length > 200) {
    return '摘要不超过 200 字';
  }
  return null;
}

async function save() {
  const invalid = validate();
  if (invalid) {
    formError.value = invalid;
    return;
  }
  saving.value = true;
  formError.value = null;
  const payload = {
    slug: form.slug.trim(),
    category: form.category,
    status: form.status,
    sortOrder: Number(form.sortOrder) || 0,
    titleZhCn: form.titleZhCn.trim(),
    titleZhTw: form.titleZhTw.trim(),
    excerptZhCn: form.excerptZhCn.trim(),
    excerptZhTw: form.excerptZhTw.trim(),
    contentZhCn: form.contentZhCn.trim(),
    contentZhTw: form.contentZhTw.trim(),
    coverUrl: form.coverUrl.trim(),
  };
  try {
    if (form.id) {
      await adminPatchArticle(form.id, payload);
      toast.push('文章已保存');
    } else {
      await adminCreateArticle(payload);
      toast.push('文章已创建');
    }
    editing.value = false;
    await load();
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function remove(row: AdminArticleDto) {
  if (!window.confirm(`确认删除文章《${row.titleZhCn}》？此操作不可恢复。`)) return;
  try {
    await adminDeleteArticle(row.id);
    toast.push('已删除');
    await load();
  } catch (error) {
    toast.push(error instanceof Error ? error.message : '删除失败', 'error');
  }
}

async function toggleStatus(row: AdminArticleDto) {
  try {
    await adminPatchArticle(row.id, { status: row.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' });
    toast.push(row.status === 'PUBLISHED' ? '已转为草稿' : '已发布');
    await load();
  } catch (error) {
    toast.push(error instanceof Error ? error.message : '操作失败', 'error');
  }
}
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>知识文章</h1>
      <div class="admin-row">
        <button type="button" class="btn btn--primary btn--sm" @click="openCreate">新建文章</button>
      </div>
    </div>

    <section v-if="editing" class="admin-panel" aria-label="文章编辑">
      <div class="admin-row" style="justify-content: space-between; margin-bottom: 12px">
        <h2 style="margin: 0">{{ form.id ? '编辑文章' : '新建文章' }}</h2>
        <button type="button" class="btn btn--quiet btn--sm" @click="closeEditor">收起</button>
      </div>

      <p v-if="formError" class="form-error-summary" role="alert">{{ formError }}</p>

      <div class="kform-grid">
        <div class="field">
          <label class="label" for="k-slug">slug（网址标识，小写字母-数字-连字符）</label>
          <input id="k-slug" v-model="form.slug" class="input" maxlength="80" placeholder="why-planes-can-fly" />
        </div>
        <div class="field">
          <label class="label" for="k-cat">分类</label>
          <select id="k-cat" v-model="form.category" class="select">
            <option v-for="c in ARTICLE_CATEGORIES" :key="c" :value="c">{{ CATEGORY_LABELS[c] }}</option>
          </select>
        </div>
        <div class="field">
          <label class="label" for="k-status">状态</label>
          <select id="k-status" v-model="form.status" class="select">
            <option value="DRAFT">草稿</option>
            <option value="PUBLISHED">已发布</option>
          </select>
        </div>
        <div class="field">
          <label class="label" for="k-order">排序（小的在前）</label>
          <input id="k-order" v-model.number="form.sortOrder" class="input" type="number" min="0" max="999" />
        </div>
      </div>

      <div class="kform-grid kform-grid--2">
        <div class="field">
          <label class="label" for="k-title-cn">标题 · 简体</label>
          <input id="k-title-cn" v-model="form.titleZhCn" class="input" maxlength="100" />
        </div>
        <div class="field">
          <label class="label" for="k-title-tw">標題 · 繁體</label>
          <input id="k-title-tw" v-model="form.titleZhTw" class="input" maxlength="100" />
        </div>
        <div class="field">
          <label class="label" for="k-excerpt-cn">摘要 · 简体（≤200 字，可空）</label>
          <textarea id="k-excerpt-cn" v-model="form.excerptZhCn" class="textarea" rows="2" maxlength="200" />
        </div>
        <div class="field">
          <label class="label" for="k-excerpt-tw">摘要 · 繁體（≤200 字，可空）</label>
          <textarea id="k-excerpt-tw" v-model="form.excerptZhTw" class="textarea" rows="2" maxlength="200" />
        </div>
        <div class="field">
          <label class="label" for="k-content-cn">正文 · 简体（Markdown，≥50 字）</label>
          <textarea id="k-content-cn" v-model="form.contentZhCn" class="textarea kform-md" rows="14" />
          <span class="hint">{{ form.contentZhCn.length }} 字</span>
        </div>
        <div class="field">
          <label class="label" for="k-content-tw">正文 · 繁體（Markdown，人工审校稿，≥50 字）</label>
          <textarea id="k-content-tw" v-model="form.contentZhTw" class="textarea kform-md" rows="14" />
          <span class="hint">{{ form.contentZhTw.length }} 字</span>
        </div>
      </div>

      <div class="admin-row" style="margin-top: 12px">
        <button type="button" class="btn btn--primary" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : '保存' }}
        </button>
        <button type="button" class="btn btn--secondary" @click="closeEditor">取消</button>
        <span class="admin-hint">正文使用 Markdown：## 小标题、**加粗**、- 列表、1. 编号。</span>
      </div>
    </section>

    <div class="admin-panel">
      <div class="admin-row" style="margin-bottom: 12px">
        <select v-model="statusFilter" class="select" style="width: 130px" aria-label="状态筛选">
          <option value="ALL">全部状态</option>
          <option value="PUBLISHED">已发布</option>
          <option value="DRAFT">草稿</option>
        </select>
        <select v-model="categoryFilter" class="select" style="width: 150px" aria-label="分类筛选">
          <option value="">全部分类</option>
          <option v-for="c in ARTICLE_CATEGORIES" :key="c" :value="c">{{ CATEGORY_LABELS[c] }}</option>
        </select>
        <input
          v-model="keyword"
          class="input"
          style="width: 220px"
          placeholder="搜索标题或 slug"
          aria-label="搜索文章"
          @keyup.enter="search"
        />
        <button type="button" class="btn btn--secondary btn--sm" @click="search">查询</button>
        <span class="admin-hint">共 {{ total }} 篇</span>
      </div>

      <p v-if="failed" class="form-error-summary">载入失败，请稍后重试</p>
      <p v-else-if="loading" class="admin-hint">载入中…</p>
      <p v-else-if="items.length === 0" class="admin-hint">没有符合条件的文章。</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>标题（简）</th>
              <th>slug</th>
              <th>分类</th>
              <th>状态</th>
              <th class="num">排序</th>
              <th>更新时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in items" :key="row.id">
              <td>{{ row.titleZhCn }}</td>
              <td class="mono">{{ row.slug }}</td>
              <td>{{ CATEGORY_LABELS[row.category] ?? row.category }}</td>
              <td>
                <span class="stamp" :class="row.status === 'PUBLISHED' ? 'stamp--answered' : 'stamp--pending'">
                  {{ row.status === 'PUBLISHED' ? '已发布' : '草稿' }}
                </span>
              </td>
              <td class="num">{{ row.sortOrder }}</td>
              <td>{{ new Date(row.updatedAt).toLocaleString('zh-CN', { hour12: false }) }}</td>
              <td>
                <div class="admin-row">
                  <button type="button" class="btn btn--secondary btn--sm" @click="openEdit(row)">编辑</button>
                  <button type="button" class="btn btn--quiet btn--sm" @click="toggleStatus(row)">
                    {{ row.status === 'PUBLISHED' ? '转草稿' : '发布' }}
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" @click="remove(row)">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="totalPages > 1" class="admin-row" style="margin-top: 12px; justify-content: flex-end">
        <button type="button" class="btn btn--secondary btn--sm" :disabled="page <= 1" @click="page -= 1">
          上一页
        </button>
        <span class="admin-hint">第 {{ page }} / {{ totalPages }} 页</span>
        <button type="button" class="btn btn--secondary btn--sm" :disabled="page >= totalPages" @click="page += 1">
          下一页
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kform-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--s-3);
  margin-bottom: var(--s-3);
}

.kform-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.kform-md {
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.7;
  min-height: 260px;
}

@media (max-width: 1000px) {
  .kform-grid,
  .kform-grid--2 {
    grid-template-columns: 1fr;
  }
}
</style>
