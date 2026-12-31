/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 学习进度：保存在浏览器本地存储里
const KEY = 'yunqiao-legacy-v1'; // 云桥适配：避免与参考站进度冲突

const DEFAULT = {
  partsSeen: [],     // 认识的飞机部件 id
  lessons: [],       // 完成的原理小课堂 id
  labs: [],          // 完成的动手实验 id
  familySeen: [],    // 看过的飞行器 id
  historySeen: [],   // 读过的历史节点 id
  simTookOff: false, // 驾驶舱是否完成起飞
  quizBest: 0,       // 测验最高分
  certName: '',
  sound: false, // 云桥适配：默认静音
  theme: 'day',
  visited: [],
};

export const MISSIONS = [
  { id: 'parts', title: '构造探索家', desc: '在飞机构造页认识 6 个部件', stars: 3, icon: 'plane', page: 'structure', target: 6, count: (s) => s.partsSeen.length },
  { id: 'lessons', title: '原理小博士', desc: '完成 4 个飞行原理小课堂', stars: 4, icon: 'wind', page: 'forces', target: 4, count: (s) => s.lessons.length },
  { id: 'sim', title: '飞行小司机', desc: '在驾驶舱把飞机飞到 300 米高', stars: 3, icon: 'gauge', page: 'cockpit', target: 1, count: (s) => (s.simTookOff ? 1 : 0) },
  { id: 'family', title: '家族收藏家', desc: '认识 6 种不同的飞行器', stars: 3, icon: 'grid', page: 'family', target: 6, count: (s) => s.familySeen.length },
  { id: 'labs', title: '实验小能手', desc: '完成 2 个动手小实验', stars: 2, icon: 'flask', page: 'labs', target: 2, count: (s) => s.labs.length },
  { id: 'history', title: '历史见证者', desc: '读完 6 个航空历史节点', stars: 2, icon: 'clock', page: 'history', target: 6, count: (s) => s.historySeen.length },
  { id: 'quiz', title: '闯关达人', desc: '闯关挑战拿到 80 分以上', stars: 3, icon: 'trophy', page: 'quiz', target: 1, count: (s) => (s.quizBest >= 80 ? 1 : 0) },
];

export const CERT_STARS = 12;

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const saved = JSON.parse(raw);
    const merged = { ...DEFAULT, ...saved };
    for (const k of Object.keys(DEFAULT)) if (Array.isArray(DEFAULT[k]) && !Array.isArray(merged[k])) merged[k] = [];
    return merged;
  } catch (e) {
    return { ...DEFAULT };
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式下可能失败 */ }
}

export const getState = () => state;

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function emit() { save(); listeners.forEach((fn) => fn(state)); }

export function update(mutator) {
  const before = missionStatus();
  const next = { ...state };
  mutator(next);
  state = next;
  emit();
  const after = missionStatus();
  after.forEach((m, i) => { if (m.done && !before[i].done) newlyDone.push(m); });
  if (newlyDone.length) {
    const list = newlyDone.splice(0);
    listeners.forEach((fn) => fn.reward && fn.reward(list));
  }
}

const newlyDone = [];

/** 往数组里添加唯一值，返回是否新增 */
export function addTo(list, value) {
  if (list.includes(value)) return false;
  list.push(value);
  return true;
}

export function missionStatus(s = state) {
  return MISSIONS.map((m) => {
    const value = Math.min(m.target, m.count(s));
    return { ...m, value, done: value >= m.target };
  });
}

export function starCount(s = state) {
  return missionStatus(s).reduce((n, m) => n + (m.done ? m.stars : 0), 0);
}

export const totalStars = MISSIONS.reduce((n, m) => n + m.stars, 0);

export function resetProgress() {
  state = { ...DEFAULT, sound: state.sound, theme: state.theme };
  emit();
}
