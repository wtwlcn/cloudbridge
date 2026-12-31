import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { AdminProfileDto } from '@yunqiao/shared';
import { adminLogin, adminLogout, adminMe } from '@/api';
import { ApiError } from '@/api/http';

export const useAdminStore = defineStore('admin', () => {
  const profile = ref<AdminProfileDto | null>(null);
  const initialized = ref(false);
  const pending = ref(0);

  const isLoggedIn = computed(() => profile.value !== null);
  const isSuperAdmin = computed(() => profile.value?.role === 'SUPERADMIN');

  async function fetchProfile(force = false): Promise<void> {
    if (initialized.value && !force) return;
    try {
      profile.value = await adminMe();
    } catch (error) {
      if (error instanceof ApiError) profile.value = null;
    } finally {
      initialized.value = true;
    }
  }

  async function login(username: string, password: string) {
    const result = await adminLogin({ username, password });
    profile.value = result.profile;
    initialized.value = true;
    return result.profile;
  }

  async function logout() {
    try {
      await adminLogout();
    } catch {
      // 忽略
    }
    profile.value = null;
  }

  function setPending(count: number) {
    pending.value = count;
  }

  function clear() {
    profile.value = null;
  }

  return { profile, initialized, pending, isLoggedIn, isSuperAdmin, fetchProfile, login, logout, setPending, clear };
});
