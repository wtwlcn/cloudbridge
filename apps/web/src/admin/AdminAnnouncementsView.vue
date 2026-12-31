<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import type { AdminAnnouncementDto } from '@yunqiao/shared';
import {
  adminAnnouncements,
  adminCreateAnnouncement,
  adminDeleteAnnouncement,
  adminPatchAnnouncement,
} from '@/api';
import { useToastStore } from '@/stores/toast';

const toast = useToastStore();

const items = ref<AdminAnnouncementDto[]>([]);
const loading = ref(true);
const failed = ref(false);

interface FormState {
  id: string | null;
  titleZhCn: string;
  titleZhTw: string;
  bodyZhCn: string;
  bodyZhTw: string;
  link: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}

function emptyForm(): FormState {
  return {
    id: null,
    titleZhCn: '',
    titleZhTw: '',
    bodyZhCn: '',
    bodyZhTw: '',
    link: '',
    isActive: true,
    startsAt: '',
    endsAt: '',
  };
}

const editing = ref(false);
const saving = ref(false);
const formError = ref<string | null>(null);
const form = reactive<FormState>(emptyForm());

/** datetime-local 输入（本地时间）→ ISO；空串 → null。 */
function toIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fmt(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    items.value = await adminAnnouncements();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openCreate() {
  Object.assign(form, emptyForm());
  formError.value = null;
  editing.value = true;
}

function openEdit(row: AdminAnnouncementDto) {
  Object.assign(form, {
    id: row.id,
    titleZhCn: row.titleZhCn,
    titleZhTw: row.titleZhTw,
    bodyZhCn: row.bodyZhCn,
    bodyZhTw: row.bodyZhTw,
    link: row.link,
    isActive: row.isActive,
    startsAt: toLocalInput(row.startsAt),
    endsAt: toLocalInput(row.endsAt),
  });
  formError.value = null;
  editing.value = true;
}

async function save() {
  if (form.titleZhCn.trim().length < 2 || form.titleZhTw.trim().length < 2) {
    formError.value = '简体与繁体标题都要填写（至少 2 个字）';
    return;
  }
  if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) {
    formError.value = '结束时间必须晚于开始时间';
    return;
  }
  saving.value = true;
  formError.value = null;
  const payload = {
    titleZhCn: form.titleZhCn.trim(),
    titleZhTw: form.titleZhTw.trim(),
    bodyZhCn: form.bodyZhCn.trim(),
    bodyZhTw: form.bodyZhTw.trim(),
    link: form.link.trim(),
    isActive: form.isActive,
    startsAt: toIso(form.startsAt),
    endsAt: toIso(form.endsAt),
  };
  try {
    if (form.id) {
      await adminPatchAnnouncement(form.id, payload);
      toast.push('公告已保存');
    } else {
      await adminCreateAnnouncement(payload);
      toast.push('公告已创建');
    }
    editing.value = false;
    await load();
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function toggle(row: AdminAnnouncementDto) {
  try {
    await adminPatchAnnouncement(row.id, { isActive: !row.isActive });
    await load();
  } catch (error) {
    toast.push(error instanceof Error ? error.message : '操作失败', 'error');
  }
}

async function remove(row: AdminAnnouncementDto) {
  if (!window.confirm(`确认删除公告《${row.titleZhCn}》？`)) return;
  try {
    await adminDeleteAnnouncement(row.id);
    toast.push('已删除');
    await load();
  } catch (error) {
    toast.push(error instanceof Error ? error.message : '删除失败', 'error');
  }
}
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>站内公告</h1>
      <button type="button" class="btn btn--primary btn--sm" @click="openCreate">新建公告</button>
    </div>

    <p class="admin-hint" style="margin-bottom: 12px">
      激活且在时间窗内的公告会显示在公开站顶栏下方，最多同时显示 5 条；留空时间表示不限。
    </p>

    <section v-if="editing" class="admin-panel" aria-label="公告编辑">
      <div class="admin-row" style="justify-content: space-between; margin-bottom: 12px">
        <h2 style="margin: 0">{{ form.id ? '编辑公告' : '新建公告' }}</h2>
        <button type="button" class="btn btn--quiet btn--sm" @click="editing = false">收起</button>
      </div>

      <p v-if="formError" class="form-error-summary" role="alert">{{ formError }}</p>

      <div class="aform-grid">
        <div class="field">
          <label class="label" for="a-title-cn">标题 · 简体</label>
          <input id="a-title-cn" v-model="form.titleZhCn" class="input" maxlength="80" />
        </div>
        <div class="field">
          <label class="label" for="a-title-tw">標題 · 繁體</label>
          <input id="a-title-tw" v-model="form.titleZhTw" class="input" maxlength="80" />
        </div>
        <div class="field">
          <label class="label" for="a-body-cn">正文 · 简体（≤300 字，可空）</label>
          <textarea id="a-body-cn" v-model="form.bodyZhCn" class="textarea" rows="2" maxlength="300" />
        </div>
        <div class="field">
          <label class="label" for="a-body-tw">正文 · 繁體（≤300 字，可空）</label>
          <textarea id="a-body-tw" v-model="form.bodyZhTw" class="textarea" rows="2" maxlength="300" />
        </div>
        <div class="field">
          <label class="label" for="a-link">链接（站内路径如 /zh-CN/qa 或 https 链接，可空）</label>
          <input id="a-link" v-model="form.link" class="input" maxlength="255" placeholder="/zh-CN/register" />
        </div>
        <div class="field">
          <label class="label" for="a-start">开始时间（本地时间，可空）</label>
          <input id="a-start" v-model="form.startsAt" class="input" type="datetime-local" />
        </div>
        <div class="field">
          <label class="label" for="a-end">结束时间（本地时间，可空）</label>
          <input id="a-end" v-model="form.endsAt" class="input" type="datetime-local" />
        </div>
        <div class="field">
          <span class="label">状态</span>
          <label class="check-row">
            <input v-model="form.isActive" type="checkbox" />
            <span>激活（在公开站显示）</span>
          </label>
        </div>
      </div>

      <div class="admin-row">
        <button type="button" class="btn btn--primary" :disabled="saving" @click="save">
          {{ saving ? '保存中…' : '保存' }}
        </button>
        <button type="button" class="btn btn--secondary" @click="editing = false">取消</button>
      </div>
    </section>

    <div class="admin-panel" style="padding: 0">
      <p v-if="failed" class="form-error-summary" style="margin: 16px">载入失败，请稍后重试</p>
      <p v-else-if="loading" class="admin-hint" style="padding: 16px">载入中…</p>
      <p v-else-if="items.length === 0" class="admin-hint" style="padding: 16px">还没有公告。</p>
      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>标题（简）</th>
              <th>状态</th>
              <th>时间窗</th>
              <th>链接</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in items" :key="row.id">
              <td>
                <div>{{ row.titleZhCn }}</div>
                <div class="admin-hint">{{ row.titleZhTw }}</div>
              </td>
              <td>
                <span class="stamp" :class="row.isActive ? 'stamp--answered' : 'stamp--pending'">
                  {{ row.isActive ? '已激活' : '未激活' }}
                </span>
              </td>
              <td class="small">{{ fmt(row.startsAt) }}<br />至 {{ fmt(row.endsAt) }}</td>
              <td class="small" style="overflow-wrap: anywhere">{{ row.link || '—' }}</td>
              <td>
                <div class="admin-row">
                  <button type="button" class="btn btn--secondary btn--sm" @click="openEdit(row)">编辑</button>
                  <button type="button" class="btn btn--quiet btn--sm" @click="toggle(row)">
                    {{ row.isActive ? '停用' : '激活' }}
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" @click="remove(row)">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.aform-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--s-3);
  margin-bottom: var(--s-3);
}

@media (max-width: 900px) {
  .aform-grid {
    grid-template-columns: 1fr;
  }
}
</style>
