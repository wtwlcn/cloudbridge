<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { resetPasswordSchema } from '@yunqiao/shared';
import { resetPassword } from '@/api';
import { useLocalePath } from '@/composables/useLocalePath';
import { errorMessage, fieldErrors } from '@/utils/api-error';

const { t } = useI18n();
const { path } = useLocalePath();
const route = useRoute();

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const form = reactive({ newPassword: '', confirmPassword: '' });
const submitting = ref(false);
const done = ref(false);
const formError = ref<string | null>(null);
const errors = ref<Record<string, string>>({});

function err(key: string): string {
  const code = errors.value[key];
  if (!code) return '';
  const k = `errors.${code}`;
  const text = t(k);
  return text === k ? code : text;
}

async function submit() {
  formError.value = null;
  errors.value = {};
  if (!token.value) {
    formError.value = t('auth.resetInvalidBody');
    return;
  }
  const parsed = resetPasswordSchema.safeParse({ token: token.value, ...form });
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
    await resetPassword({ token: token.value, newPassword: form.newPassword, confirmPassword: form.confirmPassword });
    done.value = true;
  } catch (error) {
    errors.value = fieldErrors(error);
    formError.value = errorMessage(error, t);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-card panel">
      <template v-if="done">
        <h1 class="auth-title">{{ t('auth.resetDoneTitle') }}</h1>
        <p class="muted auth-sub">{{ t('auth.resetDoneBody') }}</p>
        <RouterLink :to="path('/login')" class="btn btn--primary btn-block">{{ t('auth.backToLogin') }}</RouterLink>
      </template>

      <template v-else-if="!token">
        <h1 class="auth-title">{{ t('auth.resetInvalidTitle') }}</h1>
        <p class="muted auth-sub">{{ t('auth.resetInvalidBody') }}</p>
        <RouterLink :to="path('/forgot-password')" class="btn btn--primary btn-block">
          {{ t('auth.forgotTitle') }}
        </RouterLink>
      </template>

      <template v-else>
        <h1 class="auth-title">{{ t('auth.resetTitle') }}</h1>
        <p class="muted auth-sub">{{ t('auth.resetSubtitle') }}</p>

        <div v-if="formError" class="form-error-summary" role="alert">{{ formError }}</div>

        <form novalidate @submit.prevent="submit">
          <div class="field">
            <label class="label" for="rp-new">{{ t('auth.newPassword') }}</label>
            <input id="rp-new" v-model="form.newPassword" class="input" type="password" autocomplete="new-password" maxlength="72" />
            <p v-if="err('newPassword')" class="error-text">{{ err('newPassword') }}</p>
          </div>
          <div class="field">
            <label class="label" for="rp-confirm">{{ t('auth.confirmPassword') }}</label>
            <input id="rp-confirm" v-model="form.confirmPassword" class="input" type="password" autocomplete="new-password" maxlength="72" />
            <p v-if="err('confirmPassword')" class="error-text">{{ err('confirmPassword') }}</p>
          </div>
          <button type="submit" class="btn btn--primary btn-block" :disabled="submitting">
            {{ submitting ? t('common.saving') : t('auth.resetButton') }}
          </button>
        </form>
      </template>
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
</style>
