<script setup lang="ts">
defineProps<{ lines?: number }>();
</script>

<template>
  <div class="skeleton" role="status" aria-live="polite">
    <span class="sr-only">…</span>
    <div v-for="n in lines ?? 3" :key="n" class="skeleton__line" />
  </div>
</template>
