<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { RegionCode } from '@yunqiao/shared';
import { changePasswordSchema, profilePatchSchema } from '@yunqiao/shared';
import { changePassword, deleteAccount, patchMe, resendVerification } from '@/api';
import DistrictPicker from '@/components/DistrictPicker.vue';
import ModalDialog from '@/components/ModalDialog.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';
import { errorMessage, fieldErrors } from '@/utils/api-error';
import { formatDate } from '@/utils/format';

const { t } = useI18n();
const { locale, path } = useLocalePath();
const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const profileForm = reactive({
  nickname: '',
  region: '' as RegionCode | '',
  districtCode: '',
  email: '',
});
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });
const deleteOpen = ref(false);
const deletePassword = ref('');

const savingProfile = ref(false);
const profileErrors = ref<Record<string, string>>({});
const profileError = ref<string | null>(null);

const savingPwd = ref(false);
const pwdErrors = ref<Record<string, string>>({});
const pwdError = ref<string | null>(null);
const deleting = ref(false);
const deleteError = ref<string | null>(null);

function syncForm() {
  if (!auth.profile) return;
  profileForm.nickname = auth.profile.nickname;
  profileForm.region = auth.profile.region ?? '';
  profileForm.districtCode = auth.profile.districtCode ?? '';
  profileForm.email = auth.profile.email ?? '';
}

onMounted(async () => {
  await auth.fetchProfile();
  syncForm();
});
watch(() => auth.profile?.id, syncForm);

const trustLabel = computed(() => {
  const level = auth.profile?.trustLevel;
  if (level === 'VERIFIED') return t('account.trustVerified');
  if (level === 'TRUSTED') return t('account.trustTrusted');
  return t('account.trustNew');
});

function errOf(map: Record<string, string>, key: string): string {
  const code = map[key];
  if (!code) return '';
  const k = `errors.${code}`;
  const text = t(k);
  return text === k ? code : text;
}

async function saveProfile() {
  profileError.value = null;
  profileErrors.value = {};
  const payload = {
    nickname: profileForm.nickname.trim(),
    region: profileForm.region || null,
    districtCode: profileForm.region && profileForm.districtCode ? profileForm.districtCode : null,
    email: profileForm.email.trim() || null,
  };
  const parsed = profilePatchSchema.safeParse(payload);
  if (!parsed.success) {
    const map: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] ? String(issue.path[0]) : 'form';
      if (!map[field]) map[field] = issue.message;
    }
    profileErrors.value = map;
    profileError.value = t('errors.VALIDATION_ERROR');
    return;
  }
  savingProfile.value = true;
  try {
    const updated = await patchMe(parsed.data);
    auth.profile = updated;
    toast.push(t('account.profileSaved'));
  } catch (error) {
    profileErrors.value = fieldErrors(error);
    profileError.value = errorMessage(error, t);
  } finally {
    savingProfile.value = false;
  }
}

async function submitPassword() {
  pwdError.value = null;
  pwdErrors.value = {};
  const parsed = changePasswordSchema.safeParse(pwdForm);
  if (!parsed.success) {
    const map: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] ? String(issue.path[0]) : 'form';
      if (!map[field]) map[field] = issue.message;
    }
    pwdErrors.value = map;
    pwdError.value = t('errors.VALIDATION_ERROR');
    return;
  }
  savingPwd.value = true;
  try {
    await changePassword({ ...pwdForm });
    pwdForm.oldPassword = '';
    pwdForm.newPassword = '';
    pwdForm.confirmPassword = '';
    toast.push(t('account.passwordChanged'));
  } catch (error) {
    pwdErrors.value = fieldErrors(error);
    pwdError.value = errorMessage(error, t);
  } finally {
    savingPwd.value = false;
  }
}

async function logout() {
  await auth.logout();
  toast.push(t('auth.loggedOut'));
  await router.push(path('/'));
}

async function confirmDelete() {
  deleteError.value = null;
  if (!deletePassword.value) {
    deleteError.value = t('errors.REQUIRED');
    return;
  }
  deleting.value = true;
  try {
    await deleteAccount(deletePassword.value);
    deleteOpen.value = false;
    auth.clear();
    toast.push(t('account.deleted'));
    await router.push(path('/'));
  } catch (error) {
    deleteError.value = errorMessage(error, t);
  } finally {
    deleting.value = false;
  }
}

async function resend() {
  try {
    const res = await resendVerification();
    toast.push(res.sent ? t('account.verifySent') : t('account.verifyUnavailable'));
  } catch (error) {
    toast.push(errorMessage(error, t), 'error');
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div class="container">
        <h1>{{ t('account.title') }}</h1>
        <p v-if="auth.profile">
          {{ t('account.joinedAt', { date: formatDate(auth.profile.createdAt, locale) }) }}
          · {{ trustLabel }}
          · {{ t('account.quota', { used: auth.profile.quotaUsedToday, total: auth.profile.quotaPerDay }) }}
        </p>
      </div>
    </div>

    <div v-if="auth.profile" class="container acc">
      <section class="panel acc__section">
        <h2 class="acc__h2">{{ t('account.profileTitle') }}</h2>
        <div v-if="profileError" class="form-error-summary" role="alert">{{ profileError }}</div>
        <form novalidate @submit.prevent="saveProfile">
          <div class="field">
            <label class="label" for="acc-nickname">{{ t('account.nickname') }}</label>
            <input id="acc-nickname" v-model="profileForm.nickname" class="input" type="text" maxlength="24" />
            <p v-if="errOf(profileErrors, 'nickname')" class="error-text">{{ errOf(profileErrors, 'nickname') }}</p>
          </div>

          <DistrictPicker
            :region="profileForm.region"
            :district-code="profileForm.districtCode"
            show-optional
            @update:region="profileForm.region = $event"
            @update:district-code="profileForm.districtCode = $event"
          />
          <p v-if="errOf(profileErrors, 'districtCode')" class="error-text mb">{{ errOf(profileErrors, 'districtCode') }}</p>

          <div class="field">
            <label class="label" for="acc-email">{{ t('account.email') }} <span class="muted small">{{ t('common.optional') }}</span></label>
            <input id="acc-email" v-model="profileForm.email" class="input" type="email" maxlength="120" />
            <p v-if="auth.profile.email && !auth.profile.emailVerified" class="hint">
              {{ t('account.emailUnverified') }}
              <button type="button" class="btn btn--quiet btn--sm" @click="resend">{{ t('account.resendVerify') }}</button>
            </p>
            <p v-if="errOf(profileErrors, 'email')" class="error-text">{{ errOf(profileErrors, 'email') }}</p>
          </div>

          <button type="submit" class="btn btn--primary" :disabled="savingProfile">
            {{ savingProfile ? t('common.saving') : t('account.saveProfile') }}
          </button>
        </form>
      </section>

      <section class="panel acc__section">
        <h2 class="acc__h2">{{ t('account.passwordTitle') }}</h2>
        <div v-if="pwdError" class="form-error-summary" role="alert">{{ pwdError }}</div>
        <form novalidate @submit.prevent="submitPassword">
          <div class="field">
            <label class="label" for="acc-old">{{ t('account.oldPassword') }}</label>
            <input id="acc-old" v-model="pwdForm.oldPassword" class="input" type="password" autocomplete="current-password" maxlength="72" />
            <p v-if="errOf(pwdErrors, 'oldPassword')" class="error-text">{{ errOf(pwdErrors, 'oldPassword') }}</p>
          </div>
          <div class="field">
            <label class="label" for="acc-new">{{ t('account.newPassword') }}</label>
            <input id="acc-new" v-model="pwdForm.newPassword" class="input" type="password" autocomplete="new-password" maxlength="72" />
            <p v-if="errOf(pwdErrors, 'newPassword')" class="error-text">{{ errOf(pwdErrors, 'newPassword') }}</p>
          </div>
          <div class="field">
            <label class="label" for="acc-confirm">{{ t('account.confirmPassword') }}</label>
            <input id="acc-confirm" v-model="pwdForm.confirmPassword" class="input" type="password" autocomplete="new-password" maxlength="72" />
            <p v-if="errOf(pwdErrors, 'confirmPassword')" class="error-text">{{ errOf(pwdErrors, 'confirmPassword') }}</p>
          </div>
          <button type="submit" class="btn btn--secondary" :disabled="savingPwd">
            {{ savingPwd ? t('common.saving') : t('account.changePassword') }}
          </button>
        </form>
      </section>

      <section class="panel acc__section">
        <div class="row row--between">
          <h2 class="acc__h2 acc__h2--flush">{{ t('account.logout') }}</h2>
          <button type="button" class="btn btn--secondary btn--sm" @click="logout">{{ t('account.logout') }}</button>
        </div>
      </section>

      <section class="panel acc__section acc__danger">
        <h2 class="acc__h2">{{ t('account.dangerTitle') }}</h2>
        <p class="muted">{{ t('account.dangerBody') }}</p>
        <button type="button" class="btn btn--danger btn--sm" @click="deleteOpen = true; deletePassword = ''; deleteError = null">
          {{ t('account.deleteButton') }}
        </button>
      </section>
    </div>

    <ModalDialog :open="deleteOpen" :title="t('account.deleteDialogTitle')" @close="deleteOpen = false">
      <p class="muted">{{ t('account.deleteDialogBody') }}</p>
      <div v-if="deleteError" class="form-error-summary" role="alert">{{ deleteError }}</div>
      <div class="field">
        <label class="label" for="acc-del-pwd">{{ t('account.deletePassword') }}</label>
        <input id="acc-del-pwd" v-model="deletePassword" class="input" type="password" autocomplete="current-password" />
      </div>
      <div class="dialog__actions">
        <button type="button" class="btn btn--secondary btn--sm" @click="deleteOpen = false">{{ t('common.cancel') }}</button>
        <button type="button" class="btn btn--danger btn--sm" :disabled="deleting" @click="confirmDelete">
          {{ t('account.deleteConfirm') }}
        </button>
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.acc {
  max-width: 760px;
  padding-top: var(--s-6);
  padding-bottom: var(--s-8);
  display: flex;
  flex-direction: column;
  gap: var(--s-5);
}

.acc__h2 {
  font-size: 20px;
  margin-bottom: var(--s-4);
}

.acc__h2--flush {
  margin-bottom: 0;
}

.acc__danger {
  border-color: rgba(155, 44, 44, 0.4);
}

.acc__danger .muted {
  margin-bottom: var(--s-4);
}

.mb {
  margin-bottom: var(--s-4);
}
</style>
