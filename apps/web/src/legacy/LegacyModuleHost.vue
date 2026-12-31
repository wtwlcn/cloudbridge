<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import * as OpenCC from 'opencc-js';
import '@/legacy/legacy.css';
import { setPartsLocale } from '@/legacy/data/parts.js';
import type { LegacyModule } from './legacy-host';

type LegacyKey = 'structure' | 'forces' | 'cockpit';

const props = defineProps<{ module: LegacyKey }>();
const { t, locale } = useI18n();

const host = ref<HTMLElement | null>(null);
const failed = ref<'webgl' | 'render' | null>(null);

let active: LegacyModule | null = null;
let observer: MutationObserver | null = null;
let converter: ((text: string) => string) | null = null;
let converting = false;
let mounted = false;

const loaders: Record<LegacyKey, () => Promise<{ default: LegacyModule }>> = {
  structure: () => import('@/legacy/modules/structure.js'),
  forces: () => import('@/legacy/modules/forces.js'),
  cockpit: () => import('@/legacy/modules/cockpit.js'),
};

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function convertTree(root: HTMLElement): void {
  if (!converter) return;
  converting = true;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    while (node) {
      const parentTag = node.parentElement?.tagName;
      const text = node.nodeValue ?? '';
      if (parentTag !== 'SCRIPT' && parentTag !== 'STYLE' && text.trim()) {
        const next = converter(text);
        if (next !== text) node.nodeValue = next;
      }
      node = walker.nextNode();
    }
  } finally {
    converting = false;
  }
}

function teardown(): void {
  observer?.disconnect();
  observer = null;
  if (active?.destroy) {
    try {
      active.destroy();
    } catch {
      // 模块自身清理失败不应阻塞离开页面
    }
  }
  active = null;
  converter = null;
}

async function mount(): Promise<void> {
  const el = host.value;
  if (!el) return;
  teardown();
  failed.value = null;
  el.innerHTML = '';

  if (props.module === 'structure' && !webglAvailable()) {
    failed.value = 'webgl';
    return;
  }

  try {
    const mod = await loaders[props.module]();
    if (!mounted) return;
    setPartsLocale(locale.value === 'zh-TW' ? 'zh-TW' : 'zh-CN');
    active = mod.default;
    active.render(el);
  } catch (error) {
    console.error('[legacy] module render failed', error);
    failed.value = 'render';
    return;
  }

  if (locale.value === 'zh-TW') {
    converter = OpenCC.Converter({ from: 'cn', to: 'hk' });
    convertTree(el);
    observer = new MutationObserver(() => {
      if (converting) return;
      convertTree(el);
    });
    observer.observe(el, { childList: true, subtree: true, characterData: true });
  }
}

onMounted(() => {
  mounted = true;
  void mount();
});

watch(locale, () => {
  void mount();
});

onBeforeUnmount(() => {
  mounted = false;
  teardown();
});
</script>

<template>
  <div class="legacy-shell">
    <div v-if="failed" class="legacy-fallback" role="status">
      <h3>{{ failed === 'webgl' ? t('knowledge.aircraft.noWebglTitle') : t('knowledge.aircraft.errorTitle') }}</h3>
      <p>{{ failed === 'webgl' ? t('knowledge.aircraft.noWebglBody') : t('knowledge.aircraft.errorBody') }}</p>
      <p class="legacy-fallback__hint">{{ t('knowledge.aircraft.fallbackHint') }}</p>
    </div>
    <div v-show="!failed" ref="host" class="legacy-host" :data-module="props.module"></div>
  </div>
</template>

<style scoped>
.legacy-shell {
  min-width: 0;
}

.legacy-host {
  min-height: 420px;
}

.legacy-fallback {
  border: 1px dashed var(--c-line);
  border-radius: var(--radius);
  background: var(--c-surface);
  padding: var(--s-6);
}

.legacy-fallback h3 {
  font-size: 20px;
  margin-bottom: var(--s-3);
}

.legacy-fallback p {
  color: var(--c-muted);
  max-width: 46em;
}

.legacy-fallback__hint {
  margin-top: var(--s-3);
  font-size: 14px;
}

@media (max-width: 768px) {
  .legacy-host {
    min-height: 55vh;
  }
}
</style>
