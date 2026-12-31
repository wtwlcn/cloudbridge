<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import type { SensitiveWordDto } from '@yunqiao/shared';
import {
  adminAddSensitiveWord,
  adminDeleteSensitiveWord,
  adminSensitiveWords,
  adminSettings,
  adminUpdateSettings,
} from '@/api';

const form = reactive({
  askEnabled: true,
  maintenanceMode: false,
  maintenanceMessage: '',
  contactEmail: '',
  answerSlaHours: 48,
  heroTitleZhCn: '',
  heroTitleZhTw: '',
});
const loading = ref(true);
const saving = ref(false);
const message = ref<string | null>(null);
const errorText = ref<string | null>(null);

const words = ref<SensitiveWordDto[]>([]);
const newWord = reactive({ word: '', category: 'general' });

async function load() {
  loading.value = true;
  try {
    const [settings, list] = await Promise.all([adminSettings(), adminSensitiveWords()]);
    Object.assign(form, settings);
    words.value = list;
  } catch {
    errorText.value = '载入设置失败';
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function save() {
  saving.value = true;
  message.value = null;
  errorText.value = null;
  try {
    await adminUpdateSettings({
      askEnabled: form.askEnabled,
      maintenanceMode: form.maintenanceMode,
      maintenanceMessage: form.maintenanceMessage.trim(),
      contactEmail: form.contactEmail.trim(),
      answerSlaHours: Number(form.answerSlaHours),
      heroTitleZhCn: form.heroTitleZhCn.trim(),
      heroTitleZhTw: form.heroTitleZhTw.trim(),
    });
    message.value = '设置已保存';
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function addWord() {
  if (!newWord.word.trim()) return;
  errorText.value = null;
  try {
    await adminAddSensitiveWord({ word: newWord.word.trim(), category: newWord.category.trim() || 'general', enabled: true });
    newWord.word = '';
    words.value = await adminSensitiveWords();
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '添加失败';
  }
}

async function removeWord(id: string) {
  if (!window.confirm('确认删除这个敏感词？')) return;
  try {
    await adminDeleteSensitiveWord(id);
    words.value = await adminSensitiveWords();
  } catch (error) {
    errorText.value = error instanceof Error ? error.message : '删除失败';
  }
}
</script>

<template>
  <div>
    <div class="admin-page-head">
      <h1>站点设置</h1>
      <button type="button" class="btn btn--secondary btn--sm" @click="load">刷新</button>
    </div>

    <p v-if="message" class="notice notice--info" role="status">{{ message }}</p>
    <p v-if="errorText" class="form-error-summary" role="alert">{{ errorText }}</p>
    <p v-if="loading" class="admin-hint">载入中…</p>

    <template v-else>
      <form class="admin-panel" @submit.prevent="save">
        <h2>基本设置</h2>

        <label class="check-row">
          <input v-model="form.askEnabled" type="checkbox" />
          <span>允许学生提问（关闭后全站提问入口禁用）</span>
        </label>
        <label class="check-row">
          <input v-model="form.maintenanceMode" type="checkbox" />
          <span>维护模式（全站显示横幅，提问禁用，浏览不受影响）</span>
        </label>

        <div class="field">
          <label class="label" for="s-maint">维护模式文案（留空使用默认文案）</label>
          <input id="s-maint" v-model="form.maintenanceMessage" class="input" type="text" maxlength="200" />
        </div>

        <div class="field">
          <label class="label" for="s-email">联系邮箱（显示在页脚、关于、隐私、条款页）</label>
          <input id="s-email" v-model="form.contactEmail" class="input" type="email" maxlength="120" />
        </div>

        <div class="field">
          <label class="label" for="s-sla">回答时效说明（小时）</label>
          <input id="s-sla" v-model.number="form.answerSlaHours" class="input" type="number" min="1" max="168" style="width: 120px" />
        </div>

        <div class="field">
          <label class="label" for="s-hero-cn">首页主标题（简体，4–60 字）</label>
          <input id="s-hero-cn" v-model="form.heroTitleZhCn" class="input" type="text" maxlength="60" />
        </div>
        <div class="field">
          <label class="label" for="s-hero-tw">首页主标题（繁体，4–60 字）</label>
          <input id="s-hero-tw" v-model="form.heroTitleZhTw" class="input" type="text" maxlength="60" />
        </div>

        <button type="submit" class="btn btn--primary" :disabled="saving">
          {{ saving ? '保存中…' : '保存设置' }}
        </button>
      </form>

      <div class="admin-panel">
        <h2>敏感词（只作审核提示，不自动拒绝）</h2>
        <form class="admin-row" style="margin-bottom: 12px" @submit.prevent="addWord">
          <input v-model="newWord.word" class="input" style="width: 200px" type="text" maxlength="50" placeholder="词条" aria-label="敏感词" />
          <select v-model="newWord.category" class="select" style="width: 130px" aria-label="分类">
            <option value="general">general</option>
            <option value="privacy">隐私</option>
            <option value="abuse">辱骂</option>
            <option value="ads">广告</option>
            <option value="illegal">违法</option>
          </select>
          <button type="submit" class="btn btn--secondary btn--sm">添加</button>
        </form>
        <div class="admin-row">
          <span v-for="w in words" :key="w.id" class="stamp" style="gap: 6px">
            {{ w.word }} <span class="admin-hint">{{ w.category }}</span>
            <button type="button" class="btn btn--quiet btn--sm" style="min-height: 20px; padding: 0 4px" :aria-label="`删除 ${w.word}`" @click="removeWord(w.id)">×</button>
          </span>
          <span v-if="words.length === 0" class="admin-hint">暂无敏感词</span>
        </div>
      </div>
    </template>
  </div>
</template>
