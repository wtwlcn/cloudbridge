<script setup lang="ts">
import { useToastStore } from '@/stores/toast';

const toasts = useToastStore();
</script>

<template>
  <div class="toast-host" aria-live="polite" aria-atomic="false">
    <div
      v-for="item in toasts.items"
      :key="item.id"
      class="toast"
      :class="{ 'toast--error': item.type === 'error' }"
      :role="item.type === 'error' ? 'alert' : 'status'"
    >
      <span>{{ item.message }}</span>
      <button type="button" :aria-label="'×'" @click="toasts.dismiss(item.id)">×</button>
    </div>
  </div>
</template>
