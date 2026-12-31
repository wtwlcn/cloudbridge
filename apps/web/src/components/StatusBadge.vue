<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { QuestionStatus } from '@yunqiao/shared';

const props = defineProps<{ status: QuestionStatus }>();
const { t } = useI18n();

const cls = computed(() => {
  if (props.status === 'ANSWERED') return 'stamp stamp--answered';
  if (props.status === 'PENDING' || props.status === 'PUBLISHED') return 'stamp stamp--pending';
  if (props.status === 'REJECTED') return 'stamp stamp--rejected';
  return 'stamp';
});
</script>

<template>
  <span :class="cls">{{ t(`status.${status}`) }}</span>
</template>
