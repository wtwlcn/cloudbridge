/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 通用小工具：图标、DOM、弹窗、提示条、数学函数

const svg = (body, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICON = {
  home: svg('<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9.5h12V10"/>'),
  plane: svg('<path d="M12 2.2c.8 0 1.3 1 1.3 2.1v4.6l8.2 4.9v2.2l-8.2-2.4v4.9l2.5 1.9v1.4L12 20.6l-3.8 1.2v-1.4l2.5-1.9v-4.9L2.5 16v-2.2l8.2-4.9V4.3c0-1.1.5-2.1 1.3-2.1z"/>'),
  wind: svg('<path d="M3 8h10.5a2.8 2.8 0 1 0-2.8-2.8"/><path d="M3 12h14.5a2.8 2.8 0 1 1-2.8 2.8"/><path d="M3 16h6.5a2.4 2.4 0 1 1-2.4 2.4"/>'),
  grid: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
  gauge: svg('<path d="M3.5 18a8.5 8.5 0 1 1 17 0"/><path d="M12 13.5 16 8.5"/><circle cx="12" cy="13.5" r="1.2"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>'),
  flask: svg('<path d="M9.5 3h5M10.5 3v5.6L5.6 17.4A2 2 0 0 0 7.4 20.4h9.2a2 2 0 0 0 1.8-3L13.5 8.6V3"/><path d="M8 14.5h8"/>'),
  trophy: svg('<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4.2a2.8 2.8 0 0 0 2.9 3.6M17 6h2.8a2.8 2.8 0 0 1-2.9 3.6"/><path d="M12 13v3.5M8.5 20.5h7M9.8 16.5h4.4l.6 4H9.2z"/>'),
  star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>',
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  right: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  left: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  refresh: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'),
  play: svg('<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>'),
  pause: svg('<path d="M8.5 5v14M15.5 5v14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  target: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  tag: svg('<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.4 1.4 0 0 1 0 2l-6.6 6.6a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/>'),
  moon: svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  soundOn: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>'),
  soundOff: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
  book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/><path d="M8.5 7.5h7M8.5 11h5"/>'),
  bulb: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V17h5.2v-1.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  mouse: svg('<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 7v3.5"/>'),
  layers: svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5"/>'),
  cut: svg('<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.6 20 17M8.6 15.4 20 7"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  medal: svg('<circle cx="12" cy="14.5" r="5.5"/><path d="m8.5 9.8-3-6.3h4.8L12 6.5M15.5 9.8l3-6.3h-4.8L12 6.5"/>'),
  rocket: svg('<path d="M12 2.5c3 2.2 4.5 5.6 4.5 9.2l1.8 3.3-2.6.5-1.2 3.5h-5l-1.2-3.5-2.6-.5 1.8-3.3c0-3.6 1.5-7 4.5-9.2z"/><circle cx="12" cy="10" r="2"/>'),
  shield: svg('<path d="M12 3 4.5 6v5.5c0 4.4 3 8 7.5 9.5 4.5-1.5 7.5-5.1 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.2 10"/>'),
  compass: svg('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.5 12a7.5 7.5 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7.4 7.4 0 0 0-2-1.2L14.7 3H9.3l-.4 2.6a7.4 7.4 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7.5 7.5 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7.4 7.4 0 0 0 2 1.2l.4 2.6h5.4l.4-2.6a7.4 7.4 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>'),
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const rad = (deg) => (deg * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** 把 HTML 字符串变成元素 */
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/* ---------- 弹窗 ---------- */
let modalCleanup = null;
export function openModal(inner, { wide = false, onClose, onMount } = {}) {
  closeModal();
  const root = $('#modal-root');
  const wrap = el(`<div class="modal-backdrop"><div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">${inner}</div></div>`);
  root.appendChild(wrap);
  const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
  const onClick = (e) => {
    if (e.target === wrap) closeModal();
    else if (e.target.closest('[data-close]')) closeModal();
  };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', onClick);
  const prevFocus = document.activeElement;
  modalCleanup = () => {
    document.removeEventListener('keydown', onKey);
    wrap.remove();
    if (prevFocus && prevFocus.focus) prevFocus.focus();
    if (onClose) onClose();
  };
  if (onMount) onMount(wrap);
  return wrap;
}
export function closeModal() {
  if (modalCleanup) { const f = modalCleanup; modalCleanup = null; f(); }
}
export const modalCloseButton = `<button class="modal-close" data-close aria-label="关闭">${ICON.close}</button>`;

/* ---------- 提示条 ---------- */
export function toast(text, { type = '', icon = '', ms = 2600 } = {}) {
  const root = $('#toast-root');
  const node = el(`<div class="toast ${type}">${icon}<span>${text}</span></div>`);
  root.appendChild(node);
  setTimeout(() => {
    node.classList.add('out');
    setTimeout(() => node.remove(), 320);
  }, ms);
}

/* ---------- 生命周期辅助 ---------- */
/** 收集事件监听，模块销毁时统一清理 */
export function makeScope() {
  const offs = [];
  return {
    on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      offs.push(() => target.removeEventListener(type, fn, opts));
    },
    interval(fn, ms) { const id = setInterval(fn, ms); offs.push(() => clearInterval(id)); return id; },
    timeout(fn, ms) { const id = setTimeout(fn, ms); offs.push(() => clearTimeout(id)); return id; },
    raf(fn) {
      let id = 0, alive = true;
      const loop = (t) => { if (!alive) return; fn(t); id = requestAnimationFrame(loop); };
      id = requestAnimationFrame(loop);
      offs.push(() => { alive = false; cancelAnimationFrame(id); });
    },
    add(fn) { offs.push(fn); },
    dispose() { offs.splice(0).forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); },
  };
}

/** 给滑块设置填充色进度 */
export function bindRange(input, onInput) {
  const paint = () => {
    const min = +input.min || 0, max = +input.max || 100;
    input.style.setProperty('--fill', `${((+input.value - min) / (max - min)) * 100}%`);
  };
  input.addEventListener('input', () => { paint(); if (onInput) onInput(+input.value); });
  paint();
  return paint;
}
