<script setup lang="ts">
import type { QuestionListItemDto } from '@yunqiao/shared';
import StatusBadge from './StatusBadge.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { formatDate } from '@/utils/format';
import { districtName } from '@/utils/district';

const props = defineProps<{ question: QuestionListItemDto; showTopic?: boolean }>();
const { locale, path } = useLocalePath();
</script>

<template>
  <RouterLink :to="path(`/qa/${props.question.id}`)" class="list-row">
    <span class="list-row__stamp">
      <StatusBadge :status="props.question.status" />
    </span>
    <span>
      <span class="list-row__title">{{ props.question.title }}</span>
      <span class="list-row__meta">
        <span>{{ districtName(props.question.districtCode, locale) }}</span>
        <span v-if="props.showTopic" aria-hidden="true">·</span>
        <span v-if="props.showTopic">{{ $t(`topics.${props.question.topic}`) }}</span>
      </span>
    </span>
    <span class="list-row__date">{{ formatDate(props.question.createdAt, locale) }}</span>
  </RouterLink>
</template>
