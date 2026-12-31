<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { forgotPassword } from '@/api';
import { useLocalePath } from '@/composables/useLocalePath';
import { errorMessage } from '@/utils/api-error';

const { t } = useI18n();
const { path } = useLocalePath();
const route = useRoute();
const router = useRouter();

const mode = ref<'recovery' | 'email'>('recovery');
const form = reactive({
  username: typeof route.query.identifier === 'string' ? route.query.identifier : '',
  recoveryCode: '',
  email: '',
});
const submitting = ref(false);
const formError = ref<string | null>(null);
const emailResult = ref<null | { emailSent: boolean; smtpConfigured: boolean }>(null);

const loginLink = computed(() => path('/login'));

async function submit() {
  formError.value = null;
  submitting.value = true;
  try {
    if (mode.value === 'recovery') {
      if (!form.username.trim() || !form.recoveryCode.trim()) {
        formError.value = t('errors.REQUIRED');
        return;
      }
      const res = await forgotPassword({
        mode: 'recovery',
        username: form.username.trim(),
        recoveryCode: form.recoveryCode.trim(),
      });
      if (res.resetToken) {
        await router.push({ path: path('/reset-password'), query: { token: res.resetToken } });
      }
    } else {
      if (!form.email.trim()) {
        formError.value = t('errors.REQUIRED');
        return;
      }
      const res = await forgotPassword({ mode: 'email', email: form.email.trim() });
      emailResult.value = { emailSent: res.emailSent, smtpConfigured: res.smtpConfigured };
    }
  } catch (error) {
    formError.value = errorMessage(error, t);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card panel">
      <h1 class="auth-title">{{ t('auth.forgotTitle') }}</h1>
      <p class="muted auth-sub">{{ t('auth.forgotSubtitle') }}</p>

      <div class="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="tabs__btn"
          :class="{ 'is-active': mode === 'recovery' }"
          :aria-selected="mode === 'recovery'"
          @click="mode = 'recovery'; emailResult = null; formError = null"
        >
          {{ t('auth.modeRecovery') }}
        </button>
        <button
          type="button"
          role="tab"
          class="tabs__btn"
          :class="{ 'is-active': mode === 'email' }"
          :aria-selected="mode === 'email'"
          @click="mode = 'email'; emailResult = null; formError = null"
        >
          {{ t('auth.modeEmail') }}
        </button>
      </div>

      <div v-if="formError" class="form-error-summary" role="alert">{{ formError }}</div>

      <div v-if="emailResult" class="stack">
        <template v-if="emailResult.smtpConfigured">
          <h2 class="h-small">{{ t('auth.emailSentTitle') }}</h2>
          <p class="muted">{{ t('auth.emailSentBody') }}</p>
        </template>
        <template v-else>
          <p class="notice">{{ t('auth.emailSmtpOff') }}</p>
        </template>
        <RouterLink :to="loginLink" class="btn btn--secondary btn--sm">{{ t('auth.backToLogin') }}</RouterLink>
      </div>

      <form v-else novalidate @submit.prevent="submit">
        <template v-if="mode === 'recovery'">
          <div class="field">
            <label class="label" for="fp-username">{{ t('auth.username') }}</label>
            <input id="fp-username" v-model="form.username" class="input" type="text" autocomplete="username" maxlength="20" />
          </div>
          <div class="field">
            <label class="label" for="fp-code">{{ t('auth.recoveryCode') }}</label>
            <input id="fp-code" v-model="form.recoveryCode" class="input mono" type="text" maxlength="64" autocomplete="off" />
            <span class="hint">{{ t('auth.recoveryCodeHint') }}</span>
          </div>
        </template>

        <template v-else>
          <div class="field">
            <label class="label" for="fp-email">{{ t('auth.email') }}</label>
            <input id="fp-email" v-model="form.email" class="input" type="email" autocomplete="email" maxlength="120" />
          </div>
        </template>

        <button type="submit" class="btn btn--primary btn-block" :disabled="submitting">
          {{ submitting ? t('auth.forgotSubmitting') : t('auth.forgotButton') }}
        </button>
      </form>

      <p class="small muted auth-foot">
        <RouterLink :to="loginLink">{{ t('auth.backToLogin') }}</RouterLink>
      </p>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  padding: var(--s-7) 16px;
  display: flex;
  justify-content: center;
}

.auth-card {
  width: min(440px, 100%);
}

.auth-title {
  font-size: 30px;
}

.auth-sub {
  margin: var(--s-2) 0 var(--s-5);
  font-size: 14px;
}

.tabs {
  display: inline-flex;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  overflow: hidden;
  margin-bottom: var(--s-5);
}

.tabs__btn {
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-right: 1px solid var(--c-line);
  background: transparent;
  font-size: 14px;
}

.tabs__btn:last-child {
  border-right: 0;
}

.tabs__btn.is-active {
  background: var(--c-teal);
  color: var(--c-paper);
}

.h-small {
  font-size: 20px;
}

.auth-foot {
  margin-top: var(--s-5);
  padding-top: var(--s-4);
  border-top: 1px solid var(--c-line);
}
</style>
