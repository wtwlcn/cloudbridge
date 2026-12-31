import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { StatsOverviewDto } from '@yunqiao/shared';
import { fetchStats } from '@/api';
import { useBootstrapStore } from '@/stores/bootstrap';

export type StreamStatus = 'connecting' | 'live' | 'polling';

const POLL_INTERVAL_MS = 60_000;
const HEARTBEAT_TIMEOUT_MS = 70_000;
const RETRY_DELAYS = [5_000, 15_000, 30_000];

/**
 * 公共统计通道：
 * - 正常：EventSource 收 `stats` 完整快照，整体覆盖（不做增量累加）；
 * - 断线：关闭连接，每 60 秒轮询 /stats/overview 兜底，同时按 5s/15s/30s 退避重连；
 * - 重连成功：停止轮询。
 */
export function useStatsStream() {
  const boot = useBootstrapStore();
  const status = ref<StreamStatus>('connecting');

  let source: EventSource | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let watchdog: ReturnType<typeof setInterval> | null = null;
  let lastEventAt = 0;
  let retryAttempt = 0;
  let stopped = true;

  function applySnapshot(data: StatsOverviewDto) {
    boot.applyStats(data);
    lastEventAt = Date.now();
  }

  async function pollOnce() {
    try {
      applySnapshot(await fetchStats());
    } catch {
      // 轮询失败静默，下一次再试
    }
  }

  function startPolling() {
    if (pollTimer) return;
    status.value = 'polling';
    void pollOnce();
    pollTimer = setInterval(() => void pollOnce(), POLL_INTERVAL_MS);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function closeSource() {
    if (source) {
      source.close();
      source = null;
    }
  }

  function scheduleRetry() {
    if (stopped || retryTimer) return;
    const delay = RETRY_DELAYS[Math.min(retryAttempt, RETRY_DELAYS.length - 1)] ?? 30_000;
    retryAttempt += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      connect();
    }, delay);
  }

  function handleBroken() {
    closeSource();
    startPolling();
    scheduleRetry();
  }

  function connect() {
    if (stopped) return;
    closeSource();
    try {
      source = new EventSource('/api/v1/events');
    } catch {
      handleBroken();
      return;
    }

    source.onopen = () => {
      status.value = 'live';
      retryAttempt = 0;
      lastEventAt = Date.now();
      stopPolling();
    };

    source.addEventListener('stats', (event) => {
      try {
        applySnapshot(JSON.parse((event as MessageEvent).data) as StatsOverviewDto);
      } catch {
        // 忽略坏帧
      }
    });

    source.addEventListener('ping', () => {
      lastEventAt = Date.now();
    });

    source.onerror = () => {
      if (stopped) return;
      handleBroken();
    };
  }

  function start() {
    stopped = false;
    retryAttempt = 0;
    status.value = 'connecting';
    connect();
    watchdog = setInterval(() => {
      if (status.value === 'live' && Date.now() - lastEventAt > HEARTBEAT_TIMEOUT_MS) {
        handleBroken();
      }
    }, 10_000);
  }

  function stop() {
    stopped = true;
    closeSource();
    stopPolling();
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (watchdog) {
      clearInterval(watchdog);
      watchdog = null;
    }
  }

  onMounted(start);
  onBeforeUnmount(stop);

  return { status };
}
