import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { Locale, RegisterInput, StudentProfileDto } from '@yunqiao/shared';
import {
  fetchMe,
  loginStudent,
  logoutStudent,
  registerStudent as registerApi,
} from '@/api';
import { ApiError } from '@/api/http';

export const useAuthStore = defineStore('auth', () => {
  const profile = ref<StudentProfileDto | null>(null);
  const initialized = ref(false);
  const loading = ref(false);

  const isLoggedIn = computed(() => profile.value !== null);
  const quotaLeft = computed(() => {
    if (!profile.value) return 0;
    return Math.max(0, profile.value.quotaPerDay - profile.value.quotaUsedToday);
  });

  async function fetchProfile(force = false): Promise<void> {
    if (initialized.value && !force) return;
    loading.value = true;
    try {
      profile.value = await fetchMe();
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        profile.value = null;
      }
    } finally {
      initialized.value = true;
      loading.value = false;
    }
  }

  async function login(identifier: string, password: string, remember: boolean) {
    const result = await loginStudent({ identifier, password, remember });
    profile.value = result.profile;
    initialized.value = true;
    return result.profile;
  }

  async function register(input: RegisterInput, locale: Locale) {
    const result = await registerApi(input, locale);
    profile.value = result.profile;
    initialized.value = true;
    return result;
  }

  async function logout() {
    try {
      await logoutStudent();
    } catch {
      // 即使服务端已失效也清掉本地状态
    }
    profile.value = null;
  }

  function clear() {
    profile.value = null;
  }

  return { profile, initialized, loading, isLoggedIn, quotaLeft, fetchProfile, login, register, logout, clear };
});
