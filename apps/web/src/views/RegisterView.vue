<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { RegionCode } from '@yunqiao/shared';
import { registerSchema } from '@yunqiao/shared';
import DistrictPicker from '@/components/DistrictPicker.vue';
import ModalDialog from '@/components/ModalDialog.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';
import { errorMessage, fieldErrors } from '@/utils/api-error';
import { ApiError } from '@/api/http';

const { t } = useI18n();
const { path, locale } = useLocalePath();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const form = reactive({
  username: '',
  nickname: '',
  password: '',
  confirmPassword: '',
  email: '',
  inviteCode: typeof route.query.invite === 'string' ? route.query.invite : '',
  region: '' as RegionCode | '',
  districtCode: '',
  agreeTerms: false,
});
const website = ref('');
const submitting = ref(false);
const formError = ref<string | null>(null);
const errors = ref<Record<string, string>>({});
const recoveryDialogOpen = ref(false);
const recoveryCode = ref('');
const recoveryDownloaded = ref(false);

watch(
  () => route.query.invite,
  (value) => {
    if (typeof value === 'string' && value) form.inviteCode = value;
  },
);

const strength = computed(() => {
  const p = form.password;
  if (!p) return 0;
  let score = 0;
  if (p.length >= 8) score += 1;
  if (/[A-Za-z]/.test(p) && /\d/.test(p)) score += 1;
  if (p.length >= 12 || /[^A-Za-z0-9]/.test(p)) score += 1;
  return score;
});

const strengthKey = computed(() => {
  if (strength.value <= 1) return 'auth.strengthWeak';
  if (strength.value === 2) return 'auth.strengthMedium';
  return 'auth.strengthStrong';
});

function err(key: string): string {
  const code = errors.value[key];
  if (!code) return '';
  const k = `errors.${code}`;
  const text = t(k);
  return text === k ? code : text;
}

const loginLink = computed(() => ({
  path: path('/login'),
  query: route.query.redirect ? { redirect: route.query.redirect } : {},
}));

const redirect = computed(() => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/') ? target : path('/ask');
});

async function submit() {
  formError.value = null;
  errors.value = {};

  const payload = {
    username: form.username.trim(),
    nickname: form.nickname.trim(),
    password: form.password,
    confirmPassword: form.confirmPassword,
    email: form.email.trim() || undefined,
    inviteCode: form.inviteCode.trim() || undefined,
    region: form.region || undefined,
    districtCode: form.region && form.districtCode ? form.districtCode : undefined,
    agreeTerms: form.agreeTerms as true,
    website: website.value,
  };

  const parsed = registerSchema.safeParse(payload);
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
    const result = await auth.register(parsed.data, locale.value);
    recoveryCode.value = result.recoveryCode;
    recoveryDownloaded.value = false;
    recoveryDialogOpen.value = true;
  } catch (error) {
    errors.value = fieldErrors(error);
    formError.value = errorMessage(error, t);
    if (error instanceof ApiError && error.code === 'VALIDATION_ERROR' && !Object.keys(errors.value).length) {
      translateMessages(error);
    }
  } finally {
    submitting.value = false;
  }
}

/** 后端返回的校验失败可能是中文文案（非错误码），原样显示。 */
function translateMessages(error: ApiError) {
  if (Array.isArray(error.details)) {
    const first = (error.details as Array<{ message?: string }>)[0]?.message;
    if (first && !first.includes('_') && formError.value) {
      formError.value = first;
    }
  }
}

function downloadRecovery() {
  const content = [
    '云桥平台 恢复码',
    `用户名：${form.username}`,
    `恢复码：${recoveryCode.value}`,
    '',
    '忘记密码时，在「找回密码」页输入用户名和这组恢复码。',
    '请妥善保管，不要发给别人。',
  ].join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `云桥平台-恢复码-${form.username}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  recoveryDownloaded.value = true;
}

async function confirmRecovery() {
  recoveryDialogOpen.value = false;
  toast.push(t('auth.loggedIn'));
  await router.push(redirect.value);
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card panel">
      <h1 class="auth-title">{{ t('auth.registerTitle') }}</h1>
      <p class="muted auth-sub">{{ t('auth.registerSubtitle') }}</p>

      <div v-if="formError" class="form-error-summary" role="alert">{{ formError }}</div>

      <form novalidate @submit.prevent="submit">
        <div class="field">
          <label class="label" for="reg-username">{{ t('auth.username') }} <span class="muted small">{{ t('common.required') }}</span></label>
          <input
            id="reg-username"
            v-model="form.username"
            class="input"
            type="text"
            autocomplete="username"
            maxlength="20"
            :aria-invalid="Boolean(err('username'))"
            :aria-describedby="'reg-username-rule'"
          />
          <span id="reg-username-rule" class="hint">{{ t('auth.usernameRule') }}</span>
          <p v-if="err('username')" class="error-text">{{ err('username') }}</p>
        </div>

        <div class="field">
          <label class="label" for="reg-nickname">{{ t('auth.nickname') }} <span class="muted small">{{ t('common.required') }}</span></label>
          <input
            id="reg-nickname"
            v-model="form.nickname"
            class="input"
            type="text"
            maxlength="24"
            :aria-invalid="Boolean(err('nickname'))"
          />
          <span class="hint">{{ t('auth.nicknameRule') }}</span>
          <p v-if="err('nickname')" class="error-text">{{ err('nickname') }}</p>
        </div>

        <div class="field">
          <label class="label" for="reg-password">{{ t('auth.password') }} <span class="muted small">{{ t('common.required') }}</span></label>
          <input
            id="reg-password"
            v-model="form.password"
            class="input"
            type="password"
            autocomplete="new-password"
            maxlength="72"
            :aria-invalid="Boolean(err('password'))"
          />
          <div class="field__foot">
            <span>{{ t('auth.passwordRule') }}</span>
            <span v-if="form.password" class="strength" :data-level="strength">
              {{ t('auth.strengthLabel') }}：{{ t(strengthKey) }}
            </span>
          </div>
          <p v-if="err('password')" class="error-text">{{ err('password') }}</p>
        </div>

        <div class="field">
          <label class="label" for="reg-confirm">{{ t('auth.confirmPassword') }} <span class="muted small">{{ t('common.required') }}</span></label>
          <input
            id="reg-confirm"
            v-model="form.confirmPassword"
            class="input"
            type="password"
            autocomplete="new-password"
            maxlength="72"
            :aria-invalid="Boolean(err('confirmPassword'))"
          />
          <p v-if="err('confirmPassword')" class="error-text">{{ err('confirmPassword') }}</p>
        </div>

        <div class="field">
          <label class="label" for="reg-email">{{ t('auth.email') }}</label>
          <input
            id="reg-email"
            v-model="form.email"
            class="input"
            type="email"
            autocomplete="email"
            maxlength="120"
            :aria-invalid="Boolean(err('email'))"
          />
          <span class="hint">{{ t('auth.emailHint') }}</span>
          <p v-if="err('email')" class="error-text">{{ err('email') }}</p>
        </div>

        <div class="field">
          <label class="label" for="reg-invite">{{ t('auth.inviteCode') }}</label>
          <input
            id="reg-invite"
            v-model="form.inviteCode"
            class="input"
            type="text"
            maxlength="32"
            :aria-invalid="Boolean(err('inviteCode'))"
          />
          <span class="hint">{{ t('auth.inviteHint') }}</span>
          <p v-if="err('inviteCode')" class="error-text">{{ err('inviteCode') }}</p>
        </div>

        <div class="reg-optional">
          <p class="small muted reg-optional__label">{{ t('auth.regionOptional') }}</p>
          <DistrictPicker
            :region="form.region"
            :district-code="form.districtCode"
            :label-prefix="''"
            show-optional
            @update:region="form.region = $event"
            @update:district-code="form.districtCode = $event"
          />
        </div>

        <div class="hp" aria-hidden="true">
          <label for="reg-website">website</label>
          <input id="reg-website" v-model="website" type="text" tabindex="-1" autocomplete="off" />
        </div>

        <div class="field">
          <label class="check-row">
            <input v-model="form.agreeTerms" type="checkbox" />
            <span>
              {{ t('auth.agreePrefix') }}
              <RouterLink :to="path('/terms')" target="_blank">{{ t('auth.termsLink') }}</RouterLink>
              {{ t('ask.and') }}
              <RouterLink :to="path('/privacy')" target="_blank">{{ t('auth.privacyLink') }}</RouterLink>
            </span>
          </label>
          <p v-if="err('agreeTerms')" class="error-text">{{ t('errors.REQUIRED') }}</p>
        </div>

        <button type="submit" class="btn btn--primary btn-block" :disabled="submitting">
          {{ submitting ? t('auth.registering') : t('auth.registerButton') }}
        </button>
      </form>

      <p class="small muted auth-foot">
        {{ t('auth.haveAccount') }}
        <RouterLink :to="loginLink">{{ t('auth.toLogin') }}</RouterLink>
      </p>
    </div>

    <ModalDialog :open="recoveryDialogOpen" :title="t('auth.recoveryTitle')" @close="recoveryDialogOpen = false">
      <p class="muted">{{ t('auth.recoveryBody') }}</p>
      <p class="recovery-code mono" aria-label="恢复码">{{ recoveryCode }}</p>
      <p v-if="!recoveryDownloaded" class="small muted">{{ t('auth.recoveryBody') }}</p>
      <div class="dialog__actions">
        <button type="button" class="btn btn--secondary btn--sm" @click="downloadRecovery">
          {{ t('auth.recoveryDownload') }}
        </button>
        <button type="button" class="btn btn--primary btn--sm" @click="confirmRecovery">
          {{ t('auth.recoveryConfirm') }}
        </button>
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.auth-page {
  padding: var(--s-7) 16px;
  display: flex;
  justify-content: center;
}

.auth-card {
  width: min(520px, 100%);
}

.auth-title {
  font-size: 30px;
}

.auth-sub {
  margin: var(--s-2) 0 var(--s-5);
  font-size: 14px;
}

.reg-optional {
  border-top: 1px solid var(--c-line);
  padding-top: var(--s-4);
  margin-bottom: var(--s-4);
}

.reg-optional__label {
  margin-bottom: var(--s-2);
}

.strength[data-level='1'] {
  color: var(--c-danger);
}

.strength[data-level='2'] {
  color: var(--c-signal);
}

.strength[data-level='3'] {
  color: var(--c-teal);
}

.auth-foot {
  margin-top: var(--s-5);
  padding-top: var(--s-4);
  border-top: 1px solid var(--c-line);
  text-align: center;
}

.recovery-code {
  margin: var(--s-4) 0;
  padding: var(--s-4);
  border: 1px dashed var(--c-ink);
  border-radius: var(--radius);
  background: var(--c-paper);
  font-size: 22px;
  letter-spacing: 0.06em;
  text-align: center;
  user-select: all;
  word-break: break-all;
}

.hp {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
</style>
