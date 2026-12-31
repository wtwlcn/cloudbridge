<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import * as echarts from 'echarts/core';
import { MapChart } from 'echarts/charts';
import { TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import type { QuestionListItemDto, RegionCode } from '@yunqiao/shared';
import { DISTRICTS } from '@yunqiao/shared';
import hkGeo from '@/assets/geo/hk-districts.json';
import moGeo from '@/assets/geo/mo-parishes.json';
import gdGeo from '@/assets/geo/gd-cities.json';
import { fetchQuestions } from '@/api';
import EmptyState from '@/components/EmptyState.vue';
import QuestionRow from '@/components/QuestionRow.vue';
import SkeletonLines from '@/components/SkeletonLines.vue';
import { useLocalePath } from '@/composables/useLocalePath';
import { useStatsStream } from '@/composables/useStatsStream';
import { useBootstrapStore } from '@/stores/bootstrap';
import { formatTime } from '@/utils/format';
import { maxCount, shadeFor, type GeoCollection } from '@/utils/geo';

echarts.use([MapChart, TooltipComponent, CanvasRenderer]);
echarts.registerMap('HK', hkGeo as unknown as Parameters<typeof echarts.registerMap>[1]);
echarts.registerMap('MO', moGeo as unknown as Parameters<typeof echarts.registerMap>[1]);
echarts.registerMap('GD', gdGeo as unknown as Parameters<typeof echarts.registerMap>[1]);

const HK = hkGeo as unknown as GeoCollection;
const MO = moGeo as unknown as GeoCollection;
const GD = gdGeo as unknown as GeoCollection;
const GEO_BY_REGION: Record<RegionCode, GeoCollection> = { HK, MO, GD };

const { t } = useI18n();
const { locale } = useLocalePath();
const route = useRoute();
const router = useRouter();
const boot = useBootstrapStore();
const { status: streamStatus } = useStatsStream();

const listView = ref(false);
const mobileTab = ref<RegionCode>('HK');
const loadingChart = ref(true);
const chartFailed = ref(false);

const hkEl = ref<HTMLDivElement | null>(null);
const moEl = ref<HTMLDivElement | null>(null);
const gdEl = ref<HTMLDivElement | null>(null);
let hkChart: echarts.ECharts | null = null;
let moChart: echarts.ECharts | null = null;
let gdChart: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

const zoom = ref<Record<RegionCode, number>>({ HK: 1, MO: 1, GD: 1 });
const flashCode = ref<string | null>(null);
let flashTimer: ReturnType<typeof setTimeout> | null = null;
let prevCounts: Record<string, number> = {};

const selectedDistrict = computed(() => {
  const d = route.query.district;
  return typeof d === 'string' && DISTRICTS.some((x) => x.code === d) ? d : '';
});

const selectedMeta = computed(() => DISTRICTS.find((d) => d.code === selectedDistrict.value) ?? null);


function codesOf(region: RegionCode): string[] {
  return GEO_BY_REGION[region].features.map((f) => f.properties.code);
}

const SHORT_NAMES: Record<string, { zhCn: string; zhTw: string }> = {
  'MO-FAT': { zhCn: '花地玛', zhTw: '花地瑪' },
  'MO-SAN': { zhCn: '花王堂', zhTw: '花王堂' },
  'MO-LAZ': { zhCn: '望德堂', zhTw: '望德堂' },
  'MO-SE': { zhCn: '大堂', zhTw: '大堂' },
  'MO-SAO': { zhCn: '风顺堂', zhTw: '風順堂' },
  'MO-CAR': { zhCn: '氹仔', zhTw: '氹仔' },
  'MO-COT': { zhCn: '路氹', zhTw: '路氹' },
  'MO-SFR': { zhCn: '路环', zhTw: '路環' },
};

/** 地图上的分区标签用本地化简称（去掉“区/區”后缀），避免显示成 HK-TP 这类代码。 */
function shortLabel(code: string): string {
  const fixed = SHORT_NAMES[code];
  if (fixed) return locale.value === 'zh-TW' ? fixed.zhTw : fixed.zhCn;
  const meta = DISTRICTS.find((d) => d.code === code);
  if (!meta) return code;
  const raw = locale.value === 'zh-TW' ? meta.nameZhTw : meta.nameZhCn;
  return raw.length >= 3 && /[区區市]$/.test(raw) ? raw.slice(0, -1) : raw;
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * 按提问数给分区上色：同一色系（纸白灰 → 深青）连续色阶，0 为最浅；
 * 两城各自按本城最大值缩放；选中分区用信号橙描边，不用彩虹填充。
 */
function buildOption(region: RegionCode): EChartsCoreOption {
  const counts = boot.stats.districts;
  const codes = codesOf(region);
  const max = maxCount(counts, codes);
  const selected = selectedDistrict.value;

  const data = codes.map((code) => {
    const count = counts[code] ?? 0;
    const isSelected = code === selected;
    const isFlash = code === flashCode.value;
    const ratio = max > 0 ? count / max : 0;

    let areaColor: string;
    if (isSelected) areaColor = '#B5462A';
    else if (isFlash) areaColor = '#0E322F';
    else areaColor = toHex(shadeFor(count, max));

    return {
      name: code,
      value: count,
      itemStyle: {
        areaColor,
        borderColor: isSelected ? '#B5462A' : '#FBF8F0',
        borderWidth: isSelected ? 2 : 1,
      },
      label: {
        show: count > 0,
        color: ratio > 0.55 && !isSelected ? '#FBF8F0' : isSelected ? '#FBF8F0' : '#161A1B',
      },
    };
  });

  return {
    animationDuration: 200,
    animationDurationUpdate: 200,
    tooltip: {
      trigger: 'item',
      backgroundColor: '#FBF8F0',
      borderColor: '#D6D0C2',
      textStyle: { color: '#161A1B', fontSize: 13 },
      formatter: (raw: unknown) => {
        const p = raw as { name?: string; value?: number };
        const code = p.name ?? '';
        const meta = DISTRICTS.find((d) => d.code === code);
        const name = meta ? (locale.value === 'zh-TW' ? meta.nameZhTw : meta.nameZhCn) : code;
        const gba = meta?.gba ? `（${t('map.gbaTag')}）` : '';
        return `${name}${gba}<br/>${t('map.legend')}：${p.value ?? 0}`;
      },
    },
    series: [
      {
        type: 'map',
        map: region,
        roam: true,
        scaleLimit: { min: 0.8, max: 6 },
        zoom: zoom.value[region],
        selectedMode: false,
        label: {
          show: true,
          fontSize: 10,
          fontFamily: '"PingFang SC", "PingFang HK", "Microsoft YaHei", "Noto Sans SC", sans-serif',
          formatter: (params: { name?: string }) => shortLabel(params.name ?? ''),
        },
        labelLayout: { hideOverlap: true },
        itemStyle: {
          areaColor: '#EFEBE1',
          borderColor: '#FBF8F0',
          borderWidth: 1,
        },
        emphasis: {
          label: { show: true },
          itemStyle: { areaColor: '#DCE8E2' },
        },
        data,
      },
    ],
  };
}

function toHex(shade: string): string {
  const match = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(shade);
  if (!match) return '#EFEBE1';
  return rgbToHex([Number(match[1]), Number(match[2]), Number(match[3])]);
}

function renderCharts() {
  if (!echarts) return;
  try {
    if (hkEl.value) {
      if (!hkChart) {
        hkChart = echarts.init(hkEl.value, undefined, { renderer: 'canvas' });
        hkChart.on('click', (params: unknown) => {
          const name = (params as { name?: string }).name;
          if (name) void toggleDistrict(name);
        });
      }
      hkChart.setOption(buildOption('HK'), { notMerge: false });
    }
    if (moEl.value) {
      if (!moChart) {
        moChart = echarts.init(moEl.value, undefined, { renderer: 'canvas' });
        moChart.on('click', (params: unknown) => {
          const name = (params as { name?: string }).name;
          if (name) void toggleDistrict(name);
        });
      }
      moChart.setOption(buildOption('MO'), { notMerge: false });
    }
    if (gdEl.value) {
      if (!gdChart) {
        gdChart = echarts.init(gdEl.value, undefined, { renderer: 'canvas' });
        gdChart.on('click', (params: unknown) => {
          const name = (params as { name?: string }).name;
          if (name) void toggleDistrict(name);
        });
      }
      gdChart.setOption(buildOption('GD'), { notMerge: false });
    }
    loadingChart.value = false;
    chartFailed.value = false;
  } catch (error) {
    console.error(error);
    chartFailed.value = true;
    loadingChart.value = false;
  }
}

async function toggleDistrict(code: string) {
  const next = selectedDistrict.value === code ? undefined : code;
  await router.replace({ path: route.path, query: { ...route.query, district: next } });
}

function clearSelection() {
  void router.replace({ path: route.path, query: {} });
}

function zoomBy(region: RegionCode, delta: number) {
  zoom.value = { ...zoom.value, [region]: Math.min(4, Math.max(0.8, zoom.value[region] + delta)) };
  renderCharts();
}

function resetZoom(region: RegionCode) {
  zoom.value = { ...zoom.value, [region]: 1 };
  renderCharts();
}

/* --------------------- 新问题到达：分区闪一次 200ms --------------------- */
watch(
  () => boot.stats.districts,
  (next) => {
    if (prevCounts && Object.keys(prevCounts).length > 0) {
      for (const code of Object.keys(next)) {
        if ((next[code] ?? 0) > (prevCounts[code] ?? 0)) {
          flashCode.value = code;
          if (flashTimer) clearTimeout(flashTimer);
          flashTimer = setTimeout(() => {
            flashCode.value = null;
            renderCharts();
          }, 200);
          break;
        }
      }
    }
    prevCounts = { ...next };
    if (!listView.value) {
      void nextTick(renderCharts);
    }
  },
);

watch([selectedDistrict, locale], () => {
  if (!listView.value) void nextTick(renderCharts);
});

/* ------------------------- 选中分区的问题列表 ------------------------- */
const districtQuestions = ref<QuestionListItemDto[]>([]);
const districtLoading = ref(false);
const districtFailed = ref(false);

async function loadDistrictQuestions() {
  districtLoading.value = true;
  districtFailed.value = false;
  try {
    const res = await fetchQuestions(
      { district: selectedDistrict.value || undefined, pageSize: 10, sort: 'latest' },
      locale.value,
    );
    districtQuestions.value = res.data.items;
  } catch {
    districtFailed.value = true;
  } finally {
    districtLoading.value = false;
  }
}

watch(selectedDistrict, loadDistrictQuestions, { immediate: true });
watch(locale, loadDistrictQuestions);

/* ------------------------------ 列表视图 ------------------------------ */
const listRows = computed(() => {
  const counts = boot.stats.districts;
  return DISTRICTS.map((d) => ({
    code: d.code,
    region: d.region,
    name: locale.value === 'zh-TW' ? d.nameZhTw : d.nameZhCn,
    count: counts[d.code] ?? 0,
    onMap: d.onMap,
  }));
});

const updatedText = computed(() => formatTime(boot.stats.updatedAt, locale.value));

const LEGEND_COLORS = ['#EFEBE1', '#C4D6CC', '#8FB2A6', '#4E7D74', '#123F3B'];

function legendColor(index: number): string {
  return LEGEND_COLORS[Math.min(LEGEND_COLORS.length - 1, Math.max(0, index))] ?? '#EFEBE1';
}

/** 图例最大值按本城数据缩放（与地图着色同一口径）。 */
function maxFor(region: RegionCode): number {
  return maxCount(boot.stats.districts, codesOf(region));
}

/* ------------------------------ 生命周期 ------------------------------ */

async function setup() {
  await nextTick();
  if (listView.value) return;
  renderCharts();
  if (hkEl.value && 'ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => {
      hkChart?.resize();
      moChart?.resize();
      gdChart?.resize();
    });
    resizeObserver.observe(hkEl.value);
    if (moEl.value) resizeObserver.observe(moEl.value);
    if (gdEl.value) resizeObserver.observe(gdEl.value);
  }
}

onMounted(() => {
  prevCounts = { ...boot.stats.districts };
  void setup();
});

watch(listView, async (isList) => {
  if (isList) {
    hkChart?.dispose();
    moChart?.dispose();
    gdChart?.dispose();
    hkChart = null;
    moChart = null;
    gdChart = null;
  } else {
    await nextTick();
    void setup();
  }
});

watch(mobileTab, async () => {
  await nextTick();
  if (!listView.value) renderCharts();
});

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer);
  resizeObserver?.disconnect();
  hkChart?.dispose();
  moChart?.dispose();
  gdChart?.dispose();
});
</script>

<template>
  <div>
    <div class="page-head">
      <div class="container">
        <h1>{{ t('map.title') }}</h1>
        <p>{{ t('map.subtitle') }}</p>
      </div>
    </div>

    <div class="container map-page">
      <!-- 统计条 -->
      <div class="map-stats" aria-live="polite">
        <div class="map-stats__item">
          <span class="map-stats__num mono">{{ boot.stats.total }}</span>
          <span class="map-stats__label">{{ t('home.statsTotal') }}</span>
        </div>
        <div class="map-stats__item">
          <span class="map-stats__num mono">{{ boot.stats.answered }}</span>
          <span class="map-stats__label">{{ t('home.statsAnswered') }}</span>
        </div>
        <div class="map-stats__item">
          <span class="map-stats__num mono">{{ boot.stats.coveredDistricts }}<span class="map-stats__of">/{{ boot.stats.mapDistrictTotal }}</span></span>
          <span class="map-stats__label">{{ t('home.statsCovered') }}</span>
        </div>
        <p class="map-stats__status small muted" role="status">
          <template v-if="streamStatus === 'live'">
            {{ t('map.live') }} · {{ t('map.updatedAt', { time: updatedText }) }}
          </template>
          <template v-else>{{ t('map.reconnecting') }}</template>
        </p>
        <button type="button" class="btn btn--secondary btn--sm map-view-toggle" @click="listView = !listView">
          {{ listView ? t('map.mapView') : t('map.listView') }}
        </button>
      </div>

      <!-- 地图视图 -->
      <template v-if="!listView">
        <div v-if="chartFailed" class="stack">
          <EmptyState :title="t('map.loadFailedTitle')" :body="t('map.loadFailedBody')">
            <button type="button" class="btn btn--primary btn--sm" @click="listView = true">
              {{ t('map.listView') }}
            </button>
          </EmptyState>
        </div>

        <template v-else>
          <div class="map-tabs" role="tablist" aria-label="地区">
            <button
              type="button"
              role="tab"
              class="map-tab"
              :class="{ 'is-active': mobileTab === 'HK' }"
              :aria-selected="mobileTab === 'HK'"
              @click="mobileTab = 'HK'"
            >
              {{ t('map.hk') }} <span class="mono">{{ boot.stats.byRegion.HK }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="map-tab"
              :class="{ 'is-active': mobileTab === 'MO' }"
              :aria-selected="mobileTab === 'MO'"
              @click="mobileTab = 'MO'"
            >
              {{ t('map.mo') }} <span class="mono">{{ boot.stats.byRegion.MO }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="map-tab"
              :class="{ 'is-active': mobileTab === 'GD' }"
              :aria-selected="mobileTab === 'GD'"
              @click="mobileTab = 'GD'"
            >
              {{ t('map.gd') }} <span class="mono">{{ boot.stats.byRegion.GD }}</span>
            </button>
          </div>

          <div class="map-grid">
            <section class="map-panel map-panel--hk" :class="{ 'is-mobile-hidden': mobileTab !== 'HK' }">
              <header class="map-panel__head">
                <h2>{{ t('map.hk') }}</h2>
                <div class="map-panel__tools">
                  <button type="button" class="map-tool" :aria-label="t('map.zoomIn')" @click="zoomBy('HK', 0.4)">+</button>
                  <button type="button" class="map-tool" :aria-label="t('map.zoomOut')" @click="zoomBy('HK', -0.4)">−</button>
                  <button type="button" class="map-tool map-tool--text" @click="resetZoom('HK')">{{ t('map.resetZoom') }}</button>
                </div>
              </header>
              <div class="map-canvas-wrap">
                <div ref="hkEl" class="map-canvas" role="img" :aria-label="t('map.hkAria')"></div>
                <div class="map-legend" aria-hidden="true">
                  <span class="map-legend__title">{{ t('map.legend') }}</span>
                  <span class="map-legend__scale">
                    <i v-for="n in 5" :key="n" class="map-legend__swatch" :style="{ background: legendColor(n - 1) }" />
                  </span>
                  <span class="map-legend__range mono">0–{{ Math.max(1, maxFor('HK')) }}</span>
                </div>
              </div>
            </section>

            <section class="map-panel map-panel--mo" :class="{ 'is-mobile-hidden': mobileTab !== 'MO' }">
              <header class="map-panel__head">
                <h2>{{ t('map.mo') }}</h2>
                <div class="map-panel__tools">
                  <button type="button" class="map-tool" :aria-label="t('map.zoomIn')" @click="zoomBy('MO', 0.4)">+</button>
                  <button type="button" class="map-tool" :aria-label="t('map.zoomOut')" @click="zoomBy('MO', -0.4)">−</button>
                  <button type="button" class="map-tool map-tool--text" @click="resetZoom('MO')">{{ t('map.resetZoom') }}</button>
                </div>
              </header>
              <div class="map-canvas-wrap">
                <div ref="moEl" class="map-canvas" role="img" :aria-label="t('map.moAria')"></div>
                <div class="map-legend" aria-hidden="true">
                  <span class="map-legend__title">{{ t('map.legend') }}</span>
                  <span class="map-legend__scale">
                    <i v-for="n in 5" :key="n" class="map-legend__swatch" :style="{ background: legendColor(n - 1) }" />
                  </span>
                  <span class="map-legend__range mono">0–{{ Math.max(1, maxFor('MO')) }}</span>
                </div>
              </div>
            </section>

            <section class="map-panel map-panel--gd" :class="{ 'is-mobile-hidden': mobileTab !== 'GD' }">
              <header class="map-panel__head">
                <h2>{{ t('map.gd') }} <span class="map-panel__note">{{ t('map.gdNote') }}</span></h2>
                <div class="map-panel__tools">
                  <button type="button" class="map-tool" :aria-label="t('map.zoomIn')" @click="zoomBy('GD', 0.4)">+</button>
                  <button type="button" class="map-tool" :aria-label="t('map.zoomOut')" @click="zoomBy('GD', -0.4)">−</button>
                  <button type="button" class="map-tool map-tool--text" @click="resetZoom('GD')">{{ t('map.resetZoom') }}</button>
                </div>
              </header>
              <div class="map-canvas-wrap">
                <div ref="gdEl" class="map-canvas map-canvas--gd" role="img" :aria-label="t('map.gdAria')"></div>
                <div class="map-legend" aria-hidden="true">
                  <span class="map-legend__title">{{ t('map.legend') }}</span>
                  <span class="map-legend__scale">
                    <i v-for="n in 5" :key="n" class="map-legend__swatch" :style="{ background: legendColor(n - 1) }" />
                  </span>
                  <span class="map-legend__range mono">0–{{ Math.max(1, maxFor('GD')) }}</span>
                </div>
              </div>
            </section>
          </div>

          <div class="map-meta">
            <p v-if="selectedMeta" class="map-selected">
              {{ t('map.selectedDistrict', { name: selectedMeta && (locale === 'zh-TW' ? selectedMeta.nameZhTw : selectedMeta.nameZhCn) }) }}
              <button type="button" class="btn btn--quiet btn--sm" @click="clearSelection">{{ t('map.resetSelection') }}</button>
            </p>
            <p class="small muted">{{ t('map.sourceNote') }}</p>
          </div>
        </template>

        <!-- 选中分区/全部的问题列表 -->
        <section class="map-questions">
          <h2 class="map-questions__title">
            {{
              selectedMeta
                ? `${t('map.districtQuestions')} · ${locale === 'zh-TW' ? selectedMeta.nameZhTw : selectedMeta.nameZhCn}`
                : t('map.allDistricts')
            }}
          </h2>
          <SkeletonLines v-if="districtLoading" :lines="3" />
          <EmptyState v-else-if="districtFailed" :title="t('common.loadFailed')">
            <button type="button" class="btn btn--secondary btn--sm" @click="loadDistrictQuestions">
              {{ t('common.retry') }}
            </button>
          </EmptyState>
          <EmptyState
            v-else-if="districtQuestions.length === 0"
            :title="t('map.districtEmptyTitle')"
            :body="t('map.districtEmptyBody')"
          />
          <div v-else class="hairline-list">
            <QuestionRow v-for="q in districtQuestions" :key="q.id" :question="q" show-topic />
          </div>
        </section>
      </template>

      <!-- 列表视图（无障碍与低端机兜底） -->
      <template v-else>
        <div class="map-list">
          <table class="table">
            <caption class="sr-only">{{ t('map.districtListTitle') }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ t('qa.district') }}</th>
                <th scope="col">{{ t('qa.regionTabs') }}</th>
                <th scope="col" class="num">{{ t('map.legend') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in listRows" :key="row.code">
                <td>
                  <button type="button" class="map-list__btn" :class="{ 'is-active': selectedDistrict === row.code }" @click="toggleDistrict(row.code)">
                    {{ row.name }}
                    <span v-if="!row.onMap" class="small muted">({{ t('map.otherDistrict') }})</span>
                  </button>
                </td>
                <td>{{ t(`regions.${row.region}`) }}</td>
                <td class="num">{{ row.count }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <section class="map-questions">
          <h2 class="map-questions__title">
            {{
              selectedMeta
                ? `${t('map.districtQuestions')} · ${locale === 'zh-TW' ? selectedMeta.nameZhTw : selectedMeta.nameZhCn}`
                : t('map.allDistricts')
            }}
          </h2>
          <SkeletonLines v-if="districtLoading" :lines="3" />
          <div v-else-if="districtQuestions.length === 0">
            <EmptyState :title="t('map.districtEmptyTitle')" :body="t('map.districtEmptyBody')" />
          </div>
          <div v-else class="hairline-list">
            <QuestionRow v-for="q in districtQuestions" :key="q.id" :question="q" show-topic />
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.map-page {
  padding-top: var(--s-5);
  padding-bottom: var(--s-8);
}

.map-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-5);
  padding: var(--s-4) 0;
  border-bottom: 1px solid var(--c-line);
  margin-bottom: var(--s-5);
}

.map-stats__item {
  display: flex;
  align-items: baseline;
  gap: var(--s-2);
}

.map-stats__num {
  font-size: 24px;
  font-weight: 600;
  color: var(--c-teal);
}

.map-stats__of {
  font-size: 13px;
  color: var(--c-muted);
  font-weight: 400;
}

.map-stats__label {
  font-size: 13px;
  color: var(--c-muted);
}

.map-stats__status {
  margin-left: auto;
}

.map-view-toggle {
  flex-shrink: 0;
}

.map-tabs {
  display: none;
  gap: var(--s-2);
  margin-bottom: var(--s-4);
}

.map-tab {
  flex: 1;
  min-height: 44px;
  padding: 0 6px;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  background: var(--c-surface);
  font-size: 14px;
  white-space: nowrap;
}

.map-tab.is-active {
  background: var(--c-teal);
  color: var(--c-paper);
  border-color: var(--c-teal);
}

.map-grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: var(--s-5);
  align-items: start;
}

.map-panel {
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
  overflow: hidden;
}

.map-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-3) var(--s-4);
  border-bottom: 1px solid var(--c-line);
}

.map-panel__head h2 {
  font-size: 18px;
}

.map-panel__note {
  font-size: 12px;
  font-family: var(--font-body);
  font-weight: 400;
  color: var(--c-muted);
  margin-left: var(--s-2);
}

.map-panel__tools {
  display: flex;
  gap: 4px;
}

.map-tool {
  min-width: 36px;
  height: 36px;
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  background: var(--c-surface);
  font-size: 16px;
  line-height: 1;
}

.map-tool--text {
  padding: 0 10px;
  font-size: 13px;
}

.map-tool:hover {
  border-color: var(--c-ink);
}

.map-canvas-wrap {
  position: relative;
  background: var(--map-ocean);
}

.map-canvas {
  width: 100%;
  height: 420px;
}

.map-panel--gd {
  grid-column: 1 / -1;
}

.map-canvas--gd {
  height: 520px;
}

.map-legend {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: rgba(251, 248, 240, 0.92);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--c-muted);
}

.map-legend__scale {
  display: flex;
  gap: 2px;
}

.map-legend__swatch {
  width: 16px;
  height: 8px;
  display: block;
  border: 1px solid rgba(214, 208, 194, 0.6);
}

.map-legend__range {
  font-size: 11px;
}

.map-meta {
  margin-top: var(--s-3);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}

.map-selected {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  font-size: 14px;
}

.map-questions {
  margin-top: var(--s-6);
}

.map-questions__title {
  font-size: 20px;
  margin-bottom: var(--s-4);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--c-line);
}

.map-list {
  border: 1px solid var(--c-line);
  border-radius: var(--radius-panel);
  overflow: hidden;
  background: var(--c-surface);
}

.map-list__btn {
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 15px;
  color: var(--c-ink);
  text-align: left;
  min-height: 32px;
}

.map-list__btn:hover {
  color: var(--c-teal);
  text-decoration: underline;
}

.map-list__btn.is-active {
  color: var(--c-signal);
  font-weight: 600;
}

@media (max-width: 860px) {
  .map-grid {
    grid-template-columns: 1fr;
  }

  .map-tabs {
    display: flex;
  }

  .map-panel.is-mobile-hidden {
    display: none;
  }

  .map-canvas {
    height: 320px;
  }

  .map-canvas--gd {
    height: 360px;
  }

  .map-stats__status {
    margin-left: 0;
    flex-basis: 100%;
  }

  .map-view-toggle {
    margin-left: auto;
  }
}
</style>
