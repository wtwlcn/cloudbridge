<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RegionCode } from '@yunqiao/shared';
import { districtsOfRegion, REGION_CODES } from '@yunqiao/shared';
import { useLocalePath } from '@/composables/useLocalePath';

const props = defineProps<{
  region: RegionCode | '';
  districtCode: string;
  labelPrefix?: string;
  showOptional?: boolean;
}>();
const emit = defineEmits<{
  (e: 'update:region', value: RegionCode): void;
  (e: 'update:districtCode', value: string): void;
}>();

const { t } = useI18n();
const { locale } = useLocalePath();

const list = computed(() => (props.region ? districtsOfRegion(props.region) : []));

function pickRegion(region: RegionCode) {
  emit('update:region', region);
  // 换地区时，如果当前分区不属于新地区就清空
  if (props.districtCode) {
    const valid = districtsOfRegion(region).some((d) => d.code === props.districtCode);
    if (!valid) emit('update:districtCode', '');
  }
}
</script>

<template>
  <div class="dp">
    <div class="field">
      <span class="label">{{ props.labelPrefix }}{{ t('ask.region') }}</span>
      <div class="choice-grid" role="group" :aria-label="t('ask.region')">
        <button
          v-for="r in REGION_CODES"
          :key="r"
          type="button"
          class="choice"
          :aria-pressed="props.region === r"
          @click="pickRegion(r)"
        >
          {{ t(`regions.${r}`) }}
        </button>
      </div>
    </div>

    <div v-if="props.region" class="field">
      <span class="label">{{ props.labelPrefix }}{{ t('ask.district') }}</span>
      <div class="choice-grid" role="group" :aria-label="t('ask.district')">
        <button
          v-for="d in list"
          :key="d.code"
          type="button"
          class="choice"
          :aria-pressed="props.districtCode === d.code"
          @click="emit('update:districtCode', d.code)"
        >
          {{ locale === 'zh-TW' ? d.nameZhTw : d.nameZhCn }}
        </button>
      </div>
      <span v-if="!props.showOptional" class="hint">{{ t('ask.districtHint') }}</span>
    </div>
  </div>
</template>

<style scoped>
.dp .field:last-child {
  margin-bottom: 0;
}
</style>
