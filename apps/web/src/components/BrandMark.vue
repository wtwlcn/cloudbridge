<script setup lang="ts">
defineProps<{ size?: number }>();
</script>

<template>
  <span class="brand">
    <svg
      :width="size ?? 34"
      :height="size ?? 34"
      viewBox="0 0 64 64"
      aria-hidden="true"
      class="brand__mark"
    >
      <rect width="64" height="64" rx="6" fill="var(--c-teal)" />
      <path
        d="M12 40c6-14 14-14 20 0"
        fill="none"
        stroke="var(--c-paper)"
        stroke-width="4"
        stroke-linecap="round"
      />
      <path
        d="M32 40c6-14 14-14 20 0"
        fill="none"
        stroke="var(--c-paper)"
        stroke-width="4"
        stroke-linecap="round"
      />
      <path d="M10 48h44" stroke="var(--c-signal)" stroke-width="2.5" stroke-linecap="round" />
      <rect x="46" y="46" width="8" height="8" fill="var(--c-signal)" />
    </svg>
    <span class="brand__name">{{ $t('brand.name') }}</span>
  </span>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--c-ink);
  text-decoration: none;
}

.brand__mark {
  flex-shrink: 0;
  display: block;
}

.brand__name {
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: 0;
  white-space: nowrap;
}
</style>
