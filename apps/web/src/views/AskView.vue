<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { RegionCode, TopicCode } from '@yunqiao/shared';
import { createQuestionSchema, TOPICS } from '@yunqiao/shared';
import { createQuestion } from '@/api';
import DistrictPicker from '@/components/DistrictPicker.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';
import { useBootstrapStore } from '@/stores/bootstrap';
import { useToastStore } from '@/stores/toast';
import { errorMessage, fieldErrors } from '@/utils/api-error';
import { ApiError } from '@/api/http';

const { t } = useI18n();
const { locale, path } = useLocalePath();
const route = useRoute();
const auth = useAuthStore();
const boot = useBootstrapStore();
const toast = useToastStore();

interface Draft {
  ownerId: string;
  region: RegionCode | '';
  districtCode: string;
  topic: TopicCode | '';
  nickname: string;
  title: string;
  content: string;
  agree: boolean;
}

const form = reactive<Draft>({
  ownerId: '',
  region: '',
  districtCode: '',
  topic: '',
  nickname: '',
  title: '',
  content: '',
  agree: false,
});
const website = ref('');
const startedAt = ref(Date.now());
const submitting = ref(false);
const submitted = ref(false);
const createdId = ref<string | null>(null);
const formError = ref<string | null>(null);
const errors = ref<Record<string, string>>({});

const draftKey = computed(() => `yq:ask-draft:v1:${locale.value}`);

function saveDraft() {
  if (submitted.value || !auth.isLoggedIn) return;
  try {
    sessionStorage.setItem(draftKey.value, JSON.stringify(form));
  } catch {
    // 隐私模式下可能不可写，忽略
  }
}

function clearDraftStorage() {
  try {
    sessionStorage.removeItem(draftKey.value);
  } catch {
    // 忽略
  }
}

function restoreDraft() {
  if (!auth.profile) return;
  try {
    const raw = sessionStorage.getItem(draftKey.value);
    if (!raw) return;
    const draft = JSON.parse(raw) as Partial<Draft>;
    if (draft.ownerId && draft.ownerId !== auth.profile.id) {
      clearDraftStorage();
      return;
    }
    if (draft.region) form.region = draft.region;
    if (draft.districtCode) form.districtCode = draft.districtCode;
    if (draft.topic) form.topic = draft.topic;
    if (typeof draft.nickname === 'string') form.nickname = draft.nickname;
    if (typeof draft.title === 'string') form.title = draft.title;
    if (typeof draft.content === 'string') form.content = draft.content;
    form.agree = Boolean(draft.agree);
  } catch {
    clearDraftStorage();
  }
}

function initFromProfile() {
  if (!auth.profile) return;
  form.ownerId = auth.profile.id;
  if (!form.region && auth.profile.region) form.region = auth.profile.region;
  if (!form.districtCode && auth.profile.districtCode) form.districtCode = auth.profile.districtCode;
  if (!form.nickname) form.nickname = auth.profile.nickname;
}

const topicFromQuery = computed(() => {
  const tp = route.query.topic;
  return typeof tp === 'string' && (TOPICS as Array<{ code: string }>).some((x) => x.code === tp)
    ? (tp as TopicCode)
    : null;
});

onMounted(async () => {
  await auth.fetchProfile();
  initFromProfile();
  restoreDraft();
  if (topicFromQuery.value && !form.topic) form.topic = topicFromQuery.value;
  startedAt.value = Date.now();
});

watch(
  form,
  () => {
    if (!auth.isLoggedIn) return;
    form.ownerId = auth.profile?.id ?? '';
    saveDraft();
  },
  { deep: true },
);

// 切换账号或退出时，草稿作废（规划 §3.3.4）
watch(
  () => auth.profile?.id,
  (next, prev) => {
    if (prev && next !== prev) {
      clearDraftStorage();
      Object.assign(form, {
        ownerId: next ?? '',
        region: '',
        districtCode: '',
        topic: '',
        nickname: '',
        title: '',
        content: '',
        agree: false,
      });
      if (next) initFromProfile();
    }
  },
);

onBeforeUnmount(saveDraft);

const titleLen = computed(() => form.title.trim().length);
const contentLen = computed(() => form.content.trim().length);

function clearDraft() {
  Object.assign(form, {
    ownerId: auth.profile?.id ?? '',
    region: '',
    districtCode: '',
    topic: '',
    nickname: '',
    title: '',
    content: '',
    agree: false,
  });
  clearDraftStorage();
  errors.value = {};
  formError.value = null;
  toast.push(t('ask.draftCleared'));
}

function err(key: string): string {
  const code = errors.value[key];
  if (!code) return '';
  const k = `errors.${code}`;
  const text = t(k);
  return text === k ? t('errors.VALIDATION_ERROR') : text;
}

async function submit() {
  if (submitting.value) return;
  formError.value = null;
  errors.value = {};

  const payload = {
    region: form.region,
    districtCode: form.districtCode,
    nickname: form.nickname.trim() || undefined,
    title: form.title.trim(),
    content: form.content.trim(),
    topic: form.topic,
    sourceLocale: locale.value === 'zh-TW' ? 'ZH_TW' : 'ZH_CN',
    website: website.value,
    elapsedMs: Date.now() - startedAt.value,
  };

  const parsed = createQuestionSchema.safeParse(payload);
  if (!parsed.success) {
    const map: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] ? String(issue.path[0]) : 'form';
      if (!map[field]) map[field] = issue.message;
    }
    errors.value = map;
    formError.value = t('errors.VALIDATION_ERROR');
    return;
  }

  submitting.value = true;
  try {
    const res = await createQuestion(payload, locale.value);
    createdId.value = res.id;
    submitted.value = true;
    clearDraftStorage();
    await auth.fetchProfile(true);
  } catch (error) {
    if (error instanceof ApiError) {
      errors.value = fieldErrors(error);
      formError.value = errorMessage(error, t);
      if (error.code === 'QUOTA_EXCEEDED') {
        await auth.fetchProfile(true);
      }
    } else {
      formError.value = t('errors.INTERNAL_ERROR');
    }
  } finally {
    submitting.value = false;
  }
}

function askAnother() {
  submitted.value = false;
  createdId.value = null;
  errors.value = {};
  formError.value = null;
  startedAt.value = Date.now();
  Object.assign(form, {
    ownerId: auth.profile?.id ?? '',
    region: auth.profile?.region ?? '',
    districtCode: auth.profile?.districtCode ?? '',
    topic: '',
    nickname: auth.profile?.nickname ?? '',
    title: '',
    content: '',
    agree: false,
  });
}

const loginLink = computed(() => ({
  path: path('/login'),
  query: { redirect: route.fullPath },
}));
const registerLink = computed(() => ({
  path: path('/register'),
  query: { redirect: route.fullPath },
}));
const askDisabled = computed(() => boot.askDisabled);
</script>

<template>
  <div>
    <div class="page-head">
      <div class="container">
        <h1>{{ t('ask.title') }}</h1>
        <p>{{ t('ask.subtitle') }}</p>
      </div>
    </div>

    <div class="container ask-wrap">
      <!-- 未登录 -->
      <div v-if="!auth.isLoggedIn" class="panel stack">
        <h2>{{ t('ask.loginRequiredTitle') }}</h2>
        <p class="muted">{{ t('ask.loginRequiredBody') }}</p>
        <div class="row">
          <RouterLink :to="loginLink" class="btn btn--primary">{{ t('ask.signInToAsk') }}</RouterLink>
          <RouterLink :to="registerLink" class="btn btn--secondary">{{ t('ask.signUpToAsk') }}</RouterLink>
        </div>
      </div>

      <!-- 成功页 -->
      <div v-else-if="submitted" class="panel stack ask-success">
        <div class="ask-success__mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="48" height="48">
            <rect x="1" y="1" width="46" height="46" rx="6" fill="none" stroke="var(--c-teal)" stroke-width="2" />
            <path d="M13 25l8 8 15-17" fill="none" stroke="var(--c-signal)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
        <h2>{{ t('ask.successTitle') }}</h2>
        <p class="muted">{{ t('ask.successBody') }}</p>
        <div class="row">
          <RouterLink :to="path('/my-questions')" class="btn btn--primary">{{ t('ask.goMyQuestions') }}</RouterLink>
          <button type="button" class="btn btn--secondary" @click="askAnother">{{ t('ask.askAnother') }}</button>
        </div>
      </div>

      <!-- 表单 -->
      <form v-else class="ask-form" novalidate @submit.prevent="submit">
        <div v-if="askDisabled" class="notice">{{ t('maintenance.banner') }}</div>

        <div v-if="auth.profile" class="ask-quota small muted">
          {{ t('account.quota', { used: auth.profile.quotaUsedToday, total: auth.profile.quotaPerDay }) }}
        </div>

        <div v-if="formError" class="form-error-summary" role="alert">
          {{ formError }}
        </div>

        <DistrictPicker
          :region="form.region"
          :district-code="form.districtCode"
          @update:region="form.region = $event"
          @update:district-code="form.districtCode = $event"
        />
        <p v-if="err('region') || err('districtCode')" class="error-text">{{ err('region') || err('districtCode') }}</p>

        <fieldset class="ask-fieldset">
          <legend class="label">{{ t('ask.topic') }} <span class="muted small">{{ t('common.required') }}</span></legend>
          <div class="choice-grid">
            <button
              v-for="tp in TOPICS"
              :key="tp.code"
              type="button"
              class="choice"
              :aria-pressed="form.topic === tp.code"
              @click="form.topic = tp.code"
            >
              {{ locale === 'zh-TW' ? tp.nameZhTw : tp.nameZhCn }}
            </button>
          </div>
          <p v-if="err('topic')" class="error-text">{{ err('topic') }}</p>
        </fieldset>

        <div class="field">
          <label class="label" for="ask-nickname">
            {{ t('ask.nickname') }}
            <span class="muted small">{{ t('common.optional') }}</span>
          </label>
          <input
            id="ask-nickname"
            v-model="form.nickname"
            class="input"
            type="text"
            maxlength="24"
            :placeholder="t('ask.nicknamePlaceholder')"
            :aria-invalid="Boolean(err('nickname'))"
          />
          <span class="hint">{{ t('ask.nicknameHint') }}</span>
          <p v-if="err('nickname')" class="error-text">{{ err('nickname') }}</p>
        </div>

        <div class="field">
          <label class="label" for="ask-title">
            {{ t('ask.title') }} <span class="muted small">{{ t('common.required') }}</span>
          </label>
          <input
            id="ask-title"
            v-model="form.title"
            class="input"
            type="text"
            maxlength="80"
            :placeholder="t('ask.titlePlaceholder')"
            :aria-invalid="Boolean(err('title'))"
            aria-describedby="ask-title-rule"
            @blur="form.title = form.title.trim()"
          />
          <div class="field__foot">
            <span id="ask-title-rule">{{ t('ask.titleRule') }}</span>
            <span class="mono">{{ titleLen }} / 80</span>
          </div>
          <p v-if="err('title')" class="error-text">{{ err('title') }}</p>
        </div>

        <div class="field">
          <label class="label" for="ask-content">
            {{ t('ask.content') }} <span class="muted small">{{ t('common.required') }}</span>
          </label>
          <textarea
            id="ask-content"
            v-model="form.content"
            class="textarea"
            rows="7"
            maxlength="1500"
            :placeholder="t('ask.contentPlaceholder')"
            :aria-invalid="Boolean(err('content'))"
          />
          <div class="field__foot">
            <span class="error-text" v-if="err('content')">{{ err('content') }}</span>
            <span v-else>{{ t('ask.contentRule') }}</span>
            <span class="mono">{{ contentLen }} / 1500</span>
          </div>
          <p class="hint">{{ t('ask.privacyHint') }}</p>
        </div>

        <!-- 蜜罐：正常人看不见，机器人容易填 -->
        <div class="hp" aria-hidden="true">
          <label for="ask-website">website</label>
          <input id="ask-website" v-model="website" type="text" tabindex="-1" autocomplete="off" />
        </div>

        <div class="field">
          <label class="check-row">
            <input v-model="form.agree" type="checkbox" :aria-invalid="Boolean(err('agreeTerms'))" />
            <span>
              {{ t('ask.termsPrefix') }}
              <RouterLink :to="path('/terms')" target="_blank">{{ t('ask.termsLink') }}</RouterLink>
              {{ t('ask.and') }}
              <RouterLink :to="path('/privacy')" target="_blank">{{ t('ask.privacyLink') }}</RouterLink>
            </span>
          </label>
          <p v-if="err('agreeTerms')" class="error-text">{{ err('agreeTerms') }}</p>
        </div>

        <div class="row row--between ask-actions">
          <button type="button" class="btn btn--quiet btn--sm" @click="clearDraft">{{ t('ask.clearDraft') }}</button>
          <button type="submit" class="btn btn--primary" :disabled="submitting || askDisabled">
            {{ submitting ? t('ask.submitting') : t('ask.submit') }}
          </button>
        </div>

        <p class="small muted ask-draft-note">
          {{ t('ask.draftNotice') }}
        </p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.ask-wrap {
  padding: var(--s-6) 0 var(--s-8);
  max-width: 760px;
}

.ask-form {
  padding: var(--s-5);
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
}

.ask-fieldset {
  border: 0;
  padding: 0;
  margin: 0 0 var(--s-4);
}

.ask-fieldset legend {
  padding: 0;
  margin-bottom: 6px;
}

.ask-quota {
  margin-bottom: var(--s-4);
}

.ask-actions {
  margin-top: var(--s-2);
}

.ask-draft-note {
  margin-top: var(--s-4);
}

.ask-success__mark {
  line-height: 0;
}

.hp {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

@media (max-width: 480px) {
  .ask-form {
    padding: var(--s-4);
  }
}
</style>

<style scoped>
.ask-success__mark svg path {
  stroke-dasharray: 40;
  stroke-dashoffset: 40;
  animation: check-draw 420ms 120ms ease-out forwards;
}

.ask-success__mark svg rect {
  transform-origin: center;
  animation: mark-in 260ms var(--ease) both;
}

@keyframes check-draw {
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes mark-in {
  from {
    opacity: 0;
    transform: scale(0.9);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
