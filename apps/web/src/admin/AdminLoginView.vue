<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAdminStore } from '@/stores/admin';
import { errorMessage } from '@/utils/api-error';
import { useI18n } from 'vue-i18n';

const admin = useAdminStore();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

const form = reactive({ username: '', password: '' });
const submitting = ref(false);
const error = ref<string | null>(null);

const redirect = computed(() => {
  const target = route.query.redirect;
  return typeof target === 'string' && target.startsWith('/admin') ? target : '/admin';
});

async function submit() {
  error.value = null;
  if (!form.username.trim() || !form.password) {
    error.value = '请输入用户名和密码';
    return;
  }
  submitting.value = true;
  try {
    await admin.login(form.username.trim(), form.password);
    await router.push(redirect.value);
  } catch (err) {
    error.value = errorMessage(err, t);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="admin-login">
    <div class="panel admin-login__card">
      <h1 class="admin-login__title">云桥后台</h1>
      <p class="admin-hint">仅限实践队成员使用</p>

      <div v-if="error" class="form-error-summary" role="alert">{{ error }}</div>

      <form novalidate @submit.prevent="submit">
        <div class="field">
          <label class="label" for="admin-username">管理员用户名</label>
          <input id="admin-username" v-model="form.username" class="input" type="text" autocomplete="username" maxlength="50" />
        </div>
        <div class="field">
          <label class="label" for="admin-password">密码</label>
          <input id="admin-password" v-model="form.password" class="input" type="password" autocomplete="current-password" maxlength="72" />
        </div>
        <button type="submit" class="btn btn--primary btn-block" :disabled="submitting">
          {{ submitting ? '登录中…' : '登录' }}
        </button>
      </form>
      <p class="admin-hint admin-login__note">忘记密码请联系超级管理员重置。</p>
    </div>
  </div>
</template>

<style scoped>
.admin-login {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: var(--c-paper);
}

.admin-login__card {
  width: min(400px, 100%);
}

.admin-login__title {
  font-size: 28px;
}

.admin-login__note {
  margin-top: var(--s-4);
}
</style>
