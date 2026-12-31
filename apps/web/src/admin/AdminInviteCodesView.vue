<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { DISTRICTS, REGIONS, type InviteCodeDto, type RegionCode } from '@yunqiao/shared';
import {
  adminCreateInviteCode,
  adminDeleteInviteCode,
  adminInviteCodes,
  adminPatchInviteCode,
} from '@/api';
import { useToastStore } from '@/stores/toast';

const toast = useToastStore();

const items = ref<InviteCodeDto[]>([]);
const loading = ref(true);
const failed = ref(false);
const forbidden = ref(false);

const form = reactive({
  label: '',
  code: '',
  region: '' as '' | RegionCode,
  districtCode: '',
  maxUses: 50,
  expiresAt: '',
});
const creating = ref(false);
const formError = ref<string | null>(null);

const DISTRICT_NAME: Record<string, string> = Object.fromEntries(
  DISTRICTS.map((d) => [d.code, d.nameZhCn]),
);

const districtOptions = computed(() =>
  DISTRICTS.filter((d) => !form.region || d.region === form.region),
);

function registerUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/zh-CN/register?invite=${encodeURIComponent(code)}`;
}

function fmt(iso: string | null): string {
  if (!iso) return '不限';
  return new Date(iso).toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  loading.value = true;
  failed.value = false;
  forbidden.value = false;
  try {
    items.value = await adminInviteCodes();
  } catch (error) {
    if ((error as { code?: string })?.code === 'FORBIDDEN') forbidden.value = true;
    else failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function create() {
  formError.value = null;
  if (form.label.trim().length < 2) {
    formError.value = '请填写名称（例如：XX 中学 · 2027 寒假宣讲）';
    return;
  }
  if (form.code.trim() && !/^[A-Za-z0-9-]{3,32}$/.test(form.code.trim())) {
    formError.value = '自定义邀请码只能用 3–32 位字母、数字或连字符';
    return;
  }
  creating.value = true;
  try {
    const payload: Record<string, unknown> = {
      label: form.label.trim(),
      maxUses: Number(form.maxUses) || 50,
    };
    if (form.code.trim()) payload.code = form.code.trim().toUpperCase();
    if (form.region) payload.region = form.region;
    if (form.districtCode) payload.districtCode = form.districtCode;
    if (form.expiresAt) payload.expiresAt = new Date(form.expiresAt).toISOString();
    const created = await adminCreateInviteCode(payload);
    toast.push(`邀请码已创建：${created.code}`);
    form.label = '';
    form.code = '';
    form.districtCode = '';
    form.expiresAt = '';
    form.maxUses = 50;
    await load();
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '创建失败';
  } finally {
    creating.value = false;
  }
}

async function toggle(row: InviteCodeDto) {
  try {
    await adminPatchInviteCode(row.id, { isActive: !row.isActive });
    await load();
  } catch (error) {
    toast.push(error instanceof Error ? error.message : '操作失败', 'error');
  }
}

async function remove(row: InviteCodeDto) {
  const tip = row.usedCount > 0 ? '该邀请码已有学生使用，删除将改为停用，保留记录。' : '此操作不可恢复。';
  if (!window.confirm(`确认删除邀请码 ${row.code}？${tip}`)) return;
  try {
    const res = await adminDeleteInviteCode(row.id);
    toast.push(res.deactivated ? '已有学生引用，已改为停用' : '已删除');
    await load();
  } catch (error) {
    toast.push(error instanceof Error ? error.message : '删除失败', 'error');
  }
}

async function copyLink(code: string) {
  const url = registerUrl(code);
  try {
    await navigator.clipboard.writeText(url);
    toast.push('注册链接已复制');
  } catch {
    window.prompt('复制下面的注册链接', url);
  }
}
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>学校邀请码</h1>
    </div>

    <div v-if="forbidden" class="admin-panel">
      <p class="admin-hint">仅超级管理员可以管理学校邀请码。</p>
    </div>

    <template v-else>
      <p class="admin-hint" style="margin-bottom: 12px">
        宣讲现场可把注册链接做成二维码：学生用邀请码注册后，分区自动带入、无需再选。邀请码不提升信任等级。
      </p>

      <section class="admin-panel" aria-label="创建邀请码">
        <h2>创建邀请码</h2>
        <p v-if="formError" class="form-error-summary" role="alert">{{ formError }}</p>
        <div class="iform-grid">
          <div class="field">
            <label class="label" for="i-label">名称（必填）</label>
            <input id="i-label" v-model="form.label" class="input" maxlength="80" placeholder="XX 中学 · 2027 寒假宣讲" />
          </div>
          <div class="field">
            <label class="label" for="i-code">自定义邀请码（可空，自动生成 8 位）</label>
            <input id="i-code" v-model="form.code" class="input mono" maxlength="32" placeholder="自动生成" />
          </div>
          <div class="field">
            <label class="label" for="i-region">地区（可空）</label>
            <select id="i-region" v-model="form.region" class="select" @change="form.districtCode = ''">
              <option value="">不限定</option>
              <option v-for="r in REGIONS" :key="r.code" :value="r.code">{{ r.nameZhCn }}</option>
            </select>
          </div>
          <div class="field">
            <label class="label" for="i-district">分区（可空）</label>
            <select id="i-district" v-model="form.districtCode" class="select">
              <option value="">不限定</option>
              <option v-for="d in districtOptions" :key="d.code" :value="d.code">{{ d.nameZhCn }}</option>
            </select>
          </div>
          <div class="field">
            <label class="label" for="i-max">可用次数</label>
            <input id="i-max" v-model.number="form.maxUses" class="input" type="number" min="1" max="10000" />
          </div>
          <div class="field">
            <label class="label" for="i-exp">有效期至（可空，不限）</label>
            <input id="i-exp" v-model="form.expiresAt" class="input" type="datetime-local" />
          </div>
        </div>
        <button type="button" class="btn btn--primary" :disabled="creating" @click="create">
          {{ creating ? '创建中…' : '创建邀请码' }}
        </button>
      </section>

      <div class="admin-panel" style="padding: 0">
        <p v-if="failed" class="form-error-summary" style="margin: 16px">载入失败，请稍后重试</p>
        <p v-else-if="loading" class="admin-hint" style="padding: 16px">载入中…</p>
        <p v-else-if="items.length === 0" class="admin-hint" style="padding: 16px">还没有邀请码，在线上方创建。</p>
        <div v-else class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>邀请码</th>
                <th>名称</th>
                <th>地区 / 分区</th>
                <th class="num">已用 / 上限</th>
                <th>有效期至</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in items" :key="row.id">
                <td class="mono" style="font-weight: 600">{{ row.code }}</td>
                <td>{{ row.label }}</td>
                <td>
                  {{ row.region ? (REGIONS.find((r) => r.code === row.region)?.nameZhCn ?? row.region) : '不限' }}
                  <template v-if="row.districtCode"> · {{ DISTRICT_NAME[row.districtCode] ?? row.districtCode }}</template>
                </td>
                <td class="num">{{ row.usedCount }} / {{ row.maxUses }}</td>
                <td class="small">{{ fmt(row.expiresAt) }}</td>
                <td>
                  <span class="stamp" :class="row.isActive ? 'stamp--answered' : 'stamp--pending'">
                    {{ row.isActive ? '启用' : '停用' }}
                  </span>
                </td>
                <td>
                  <div class="admin-row">
                    <button type="button" class="btn btn--secondary btn--sm" @click="copyLink(row.code)">复制注册链接</button>
                    <button type="button" class="btn btn--quiet btn--sm" @click="toggle(row)">
                      {{ row.isActive ? '停用' : '启用' }}
                    </button>
                    <button type="button" class="btn btn--danger btn--sm" @click="remove(row)">删除</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.iform-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--s-3);
  margin-bottom: var(--s-3);
}

@media (max-width: 1000px) {
  .iform-grid {
    grid-template-columns: 1fr;
  }
}
</style>
