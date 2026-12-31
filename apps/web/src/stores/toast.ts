import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface ToastItem {
  id: number;
  message: string;
  type: 'info' | 'error';
}

let seq = 0;
const TIMERS = new Map<number, ReturnType<typeof setTimeout>>();

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);

  function dismiss(id: number) {
    items.value = items.value.filter((t) => t.id !== id);
    const timer = TIMERS.get(id);
    if (timer) clearTimeout(timer);
    TIMERS.delete(id);
  }

  function push(message: string, type: 'info' | 'error' = 'info') {
    const id = ++seq;
    items.value = [...items.value, { id, message, type }];
    // 普通提示 3 秒自动消失；错误提示停留更久，但也可以手动关闭（DESIGN.md Toast）。
    const ttl = type === 'error' ? 8000 : 3000;
    TIMERS.set(
      id,
      setTimeout(() => dismiss(id), ttl),
    );
  }

  return { items, push, dismiss };
});
