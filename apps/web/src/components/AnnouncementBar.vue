<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import type { AnnouncementDto } from '@yunqiao/shared';
import { fetchAnnouncements } from '@/api';
import { useLocalePath } from '@/composables/useLocalePath';
import { useBootstrapStore } from '@/stores/bootstrap';

const { locale } = useLocalePath();
const boot = useBootstrapStore();

const STORAGE_KEY = 'yq_ann_dismissed';
const items = ref<AnnouncementDto[]>([]);
const dismissed = ref<Set<string>>(new Set());

function readDismissed(): Set<string> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function dismiss(id: string) {
  const next = new Set(dismissed.value);
  next.add(id);
  dismissed.value = next;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {
    // 隐私模式下无法写入时仅本次会话隐藏
  }
}

async function load() {
  try {
    items.value = await fetchAnnouncements(locale.value);
  } catch {
    items.value = [];
  }
}

const visible = computed(() =>
  boot.settings.maintenanceMode ? [] : items.value.filter((item) => !dismissed.value.has(item.id)),
);

onMounted(() => {
  dismissed.value = readDismissed();
  void load();
});
watch(locale, load);
</script>

<template>
  <div v-if="visible.length > 0" class="announce" role="region" :aria-label="$t('announce.region')">
    <div class="container announce__inner">
      <div class="announce__items">
        <p v-for="item in visible" :key="item.id" class="announce__item">
          <span class="announce__tag">{{ $t('announce.label') }}</span>
          <span class="announce__title">{{ item.title }}</span>
          <span v-if="item.body" class="announce__body">{{ item.body }}</span>
          <template v-if="item.link">
            <a
              v-if="item.link.startsWith('http')"
              class="announce__link"
              :href="item.link"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t('announce.more') }}
            </a>
            <RouterLink v-else class="announce__link" :to="item.link">{{ $t('announce.more') }}</RouterLink>
          </template>
          <button
            type="button"
            class="announce__close"
            :aria-label="$t('announce.dismiss')"
            @click="dismiss(item.id)"
          >
            ×
          </button>
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.announce {
  border-bottom: 1px solid var(--c-line);
  background: var(--c-surface);
}

.announce__inner {
  padding-top: var(--s-2);
  padding-bottom: var(--s-2);
}

.announce__items {
  display: grid;
  gap: var(--s-1);
}

.announce__item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--s-2);
  font-size: 14px;
  line-height: 1.6;
}

.announce__tag {
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--c-signal);
  border: 1px solid var(--c-signal);
  border-radius: 2px;
  padding: 0 4px;
  line-height: 18px;
}

.announce__title {
  font-weight: 600;
  color: var(--c-ink);
}

.announce__body {
  color: var(--c-muted);
}

.announce__link {
  color: var(--c-teal);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.announce__close {
  margin-left: auto;
  min-width: 32px;
  min-height: 32px;
  border: 0;
  background: transparent;
  color: var(--c-muted);
  font-size: 18px;
  line-height: 1;
}

.announce__close:hover {
  color: var(--c-ink);
}
</style>
