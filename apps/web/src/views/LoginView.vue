<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { loginSchema } from '@yunqiao/shared';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';
import { errorMessage } from '@/utils/api-error';

const { t } = useI18n();
const { path } = useLocalePath();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const form = reactive({ identifier: '', password: '', remember: false });
const submitting = ref(false);
const formError = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

const redirect = computed(() => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/') ? target : path('/');
});

const registerLink = computed(() => ({
  path: path('/register'),
  query: route.query.redirect ? { redirect: route.query.redirect } : {},
}));

const forgotLink = computed(() => ({
  path: path('/forgot-password'),
  query: form.identifier ? { identifier: form.identifier } : {},
}));

function err(key: string): string {
  const code = fieldErrors.value[key];
  if (!code) return '';
  const k = `errors.${code}`;
  const text = t(k);
  return text === k ? code : text;
}

async function submit() {
  formError.value = null;
  fieldErrors.value = {};
  const parsed = loginSchema.safeParse({ ...form, identifier: form.identifier.trim() });
  if (!parsed.success) {
    const map: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] ? String(issue.path[0]) : 'form';
      if (!map[field]) map[field] = issue.message;
    }
    fieldErrors.value = map;
    formError.value = t('errors.VALIDATION_ERROR');
    return;
  }

  submitting.value = true;
  try {
    await auth.login(form.identifier.trim(), form.password, form.remember);
    toast.push(t('auth.loggedIn'));
    await router.push(redirect.value);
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
      <h1 class="auth-title">{{ t('auth.loginTitle') }}</h1>
      <p class="muted auth-sub">{{ t('auth.loginSubtitle') }}</p>

      <div v-if="formError" class="form-error-summary" role="alert">{{ formError }}</div>

      <form novalidate @submit.prevent="submit">
        <div class="field">
          <label class="label" for="login-identifier">{{ t('auth.identifier') }}</label>
          <input
            id="login-identifier"
            v-model="form.identifier"
            class="input"
            type="text"
            autocomplete="username"
            maxlength="120"
            :aria-invalid="Boolean(err('identifier'))"
          />
          <p v-if="err('identifier')" class="error-text">{{ err('identifier') }}</p>
        </div>

        <div class="field">
          <label class="label" for="login-password">{{ t('auth.password') }}</label>
          <input
            id="login-password"
            v-model="form.password"
            class="input"
            type="password"
            autocomplete="current-password"
            maxlength="72"
            :aria-invalid="Boolean(err('password'))"
          />
          <p v-if="err('password')" class="error-text">{{ err('password') }}</p>
        </div>

        <label class="check-row auth-remember">
          <input v-model="form.remember" type="checkbox" />
          <span>{{ t('auth.remember') }}</span>
        </label>

        <button type="submit" class="btn btn--primary btn-block" :disabled="submitting">
          {{ submitting ? t('auth.loggingIn') : t('auth.loginButton') }}
        </button>
      </form>

      <div class="auth-links">
        <RouterLink :to="forgotLink" class="small">{{ t('auth.forgot') }}</RouterLink>
        <p class="small muted">
          {{ t('auth.noAccount') }}
          <RouterLink :to="registerLink">{{ t('auth.toRegister') }}</RouterLink>
        </p>
      </div>

      <p class="small muted auth-admin-entry">
        {{ t('auth.adminEntryHint') }}
        <RouterLink to="/admin/login" class="auth-admin-entry__link">{{ t('auth.adminEntryLink') }}</RouterLink>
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

.auth-admin-entry {
  margin-top: var(--s-4);
  padding-top: var(--s-3);
  border-top: 1px solid var(--c-line);
}

.auth-admin-entry__link {
  color: var(--c-teal);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.auth-remember {
  margin-bottom: var(--s-4);
}

.auth-links {
  margin-top: var(--s-5);
  padding-top: var(--s-4);
  border-top: 1px solid var(--c-line);
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}
</style>
