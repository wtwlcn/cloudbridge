/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 极简音效：用 WebAudio 合成，不需要任何音频文件
let ctx = null;
let enabled = false; // 云桥适配：默认静音

export function setSound(on) { enabled = !!on; }

function ensure() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, delay = 0, slideTo = 0 } = {}) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

export const sfx = {
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.07 }); },
  pop() { tone(520, 0.09, { type: 'sine', gain: 0.1, slideTo: 780 }); },
  good() { tone(660, 0.1, { type: 'triangle' }); tone(880, 0.16, { type: 'triangle', delay: 0.09 }); },
  wrong() { tone(240, 0.18, { type: 'sawtooth', gain: 0.06, slideTo: 170 }); },
  star() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', delay: i * 0.08 })); },
  whoosh() { tone(300, 0.35, { type: 'sine', gain: 0.07, slideTo: 900 }); },
};
