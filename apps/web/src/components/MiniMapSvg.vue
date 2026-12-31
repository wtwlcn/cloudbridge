<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RegionCode } from '@yunqiao/shared';
import hkGeo from '@/assets/geo/hk-districts.json';
import moGeo from '@/assets/geo/mo-parishes.json';
import gdGeo from '@/assets/geo/gd-cities.json';
import { buildMapShapes, maxCount, shadeFor, type GeoCollection } from '@/utils/geo';

const props = defineProps<{
  region: RegionCode;
  counts: Record<string, number>;
  height?: number;
  showTotals?: boolean;
  total?: number;
  activeCode?: string;
}>();

const { t } = useI18n();
const HK = hkGeo as unknown as GeoCollection;
const MO = moGeo as unknown as GeoCollection;
const GD = gdGeo as unknown as GeoCollection;
const GEO_BY_REGION: Record<RegionCode, GeoCollection> = { HK, MO, GD };
const WIDTH_BY_REGION: Record<RegionCode, number> = { HK: 220, MO: 200, GD: 380 };
const LABEL_KEY: Record<RegionCode, string> = { HK: 'map.hk', MO: 'map.mo', GD: 'map.gd' };

const shapes = computed(() => {
  const geo = GEO_BY_REGION[props.region];
  const width = WIDTH_BY_REGION[props.region];
  const height = props.height ?? 200;
  return { list: buildMapShapes(geo, width, height, 6), width, height };
});

const max = computed(() => maxCount(props.counts, shapes.value.list.map((s) => s.code)));
</script>

<template>
  <svg
    :viewBox="`0 0 ${shapes.width} ${shapes.height}`"
    class="mm"
    role="img"
    :aria-label="t(LABEL_KEY[props.region])"
  >
    <rect :width="shapes.width" :height="shapes.height" fill="var(--map-ocean)" />
    <path
      v-for="s in shapes.list"
      :key="s.code"
      :d="s.d"
      :fill="shadeFor(props.counts[s.code] ?? 0, max)"
      :stroke="props.activeCode === s.code ? 'var(--map-selected)' : 'var(--c-surface)'"
      :stroke-width="props.activeCode === s.code ? 1.4 : 0.8"
      stroke-linejoin="round"
    >
      <title>{{ s.code }}</title>
    </path>
    <text
      v-for="s in shapes.list.filter((x) => (props.counts[x.code] ?? 0) > 0)"
      :key="`n-${s.code}`"
      :x="s.cx"
      :y="s.cy"
      class="mm__num"
      text-anchor="middle"
      dominant-baseline="central"
      :fill="(props.counts[s.code] ?? 0) / (max || 1) > 0.55 ? '#FBF8F0' : '#161A1B'"
    >
      {{ props.counts[s.code] }}
    </text>
  </svg>
</template>

<style scoped>
.mm {
  display: block;
  width: 100%;
  height: auto;
  border-radius: var(--radius-sm);
}

.mm__num {
  font-family: var(--font-mono);
  font-size: 7px;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
</style>
