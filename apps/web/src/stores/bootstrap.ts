import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { BootstrapDto, Locale, SiteSettingsDto, StatsOverviewDto } from '@yunqiao/shared';
import { fetchBootstrap } from '@/api';

const EMPTY_STATS: StatsOverviewDto = {
  total: 0,
  answered: 0,
  today: 0,
  byRegion: { HK: 0, MO: 0, GD: 0 },
  districts: {},
  coveredDistricts: 0,
  mapDistrictTotal: 26,
  updatedAt: new Date().toISOString(),
};

export const useBootstrapStore = defineStore('bootstrap', () => {
  const settings = ref<SiteSettingsDto>({
    askEnabled: true,
    maintenanceMode: false,
    maintenanceMessage: '',
    contactEmail: '',
    answerSlaHours: 48,
    heroTitleZhCn: '港澳中学生的航空航天问答平台',
    heroTitleZhTw: '港澳中學生的航空航天問答平台',
  });
  const stats = ref<StatsOverviewDto>({ ...EMPTY_STATS });
  const loaded = ref(false);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const askDisabled = computed(
    () => settings.value.maintenanceMode || !settings.value.askEnabled,
  );

  async function load(locale: Locale, force = false) {
    if (loaded.value && !force) return;
    if (loading.value) return;
    loading.value = true;
    error.value = null;
    try {
      const data: BootstrapDto = await fetchBootstrap(locale);
      settings.value = data.settings;
      stats.value = data.stats;
      loaded.value = true;
    } catch (err) {
      error.value = (err as Error).message || 'load failed';
    } finally {
      loading.value = false;
    }
  }

  /** SSE 推来的是完整快照，整体覆盖，不做增量累加（规划 §3.3.5）。 */
  function applyStats(snapshot: StatsOverviewDto) {
    stats.value = snapshot;
  }

  return { settings, stats, loaded, loading, error, askDisabled, load, applyStats, EMPTY_STATS };
});
