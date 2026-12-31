/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 简易“风洞”：让气流粒子绕过物体，直观看到流线、流速快慢、气流分离和尾流
import { clamp } from '../utils.js';

const N = 190;
const TRAIL = 12;
const LANES = 16;

export function createFlow(canvas) {
  const ctx = canvas.getContext('2d');
  const st = { kind: 'airfoil', s: 4.6, R: 0.55, alpha: 0.08, speed: 1, turb: 0, camber: 0.16, gamma: 1, stall: 0 };
  let W = 0, H = 0, scale = 60, cx = 0, cy = 0, last = 0, alive = true, raf = 0, reseed = false, tNow = 0;
  const parts = [];
  const v = { x: 0, y: 0 };
  const a = { x: 0, y: 0 };

  function vel(X, Y, out) {
    const R = st.R;
    const beta = Math.atan(st.s * Math.tan(st.alpha));
    let r2 = X * X + Y * Y;
    if (r2 < R * R * 1.04) r2 = R * R * 1.04;
    const r = Math.sqrt(r2);
    const th = Math.atan2(Y, X);
    const k = (R * R) / r2;
    const vr = Math.cos(th - beta) * (1 - k);
    const vt = -Math.sin(th - beta) * (1 + k) - (st.gamma * st.speed) / (2 * Math.PI * r);
    const ct = Math.cos(th), sn = Math.sin(th);
    out.x = vr * ct - vt * sn;
    out.y = vr * sn + vt * ct;
  }

  // 物体坐标（压扁过的圆）→ 屏幕坐标
  function toScreen(X, Y, out) {
    const xb = st.s * X, yb = Y;
    const ca = Math.cos(st.alpha), sa = Math.sin(st.alpha);
    const xa = xb * ca + yb * sa;
    let ya = -xb * sa + yb * ca;
    const c = st.s * st.R;
    if (st.camber && Math.abs(xa) < c) {
      // 弯度只影响靠近翼面的气流，远处流线保持平直，不会出现折角
      const t = 1 - (xa / c) * (xa / c);
      ya += st.camber * t * t * Math.exp(-(Y * Y) / (st.R * st.R * 6));
    }
    out.x = cx + xa * scale;
    out.y = cy - ya * scale;
  }

  function spawn(p, anywhere) {
    const hw = W / scale / 2 + 0.4, hh = H / scale / 2 + 0.4;
    const gap = (2 * hh) / LANES;
    let ya = -hh + (p.lane + 0.5) * gap + (Math.random() - 0.5) * gap * 0.3;
    if (Math.abs(ya) < 0.02) ya = 0.02;
    const xa = anywhere ? -hw + Math.random() * hw * 2 : -hw - Math.random() * 0.3;
    const ca = Math.cos(st.alpha), sa = Math.sin(st.alpha);
    p.X = (xa * ca - ya * sa) / st.s;
    p.Y = xa * sa + ya * ca;
    p.wake = 0;
    resetTrail(p);
  }

  function resetTrail(p) {
    toScreen(p.X, p.Y, a);
    p.t = new Array(TRAIL * 2).fill(0).map((_, i) => (i % 2 ? a.y : a.x));
  }

  function bodyPoints() {
    const { s, R, kind } = st;
    if (kind === 'square') { const h = R * 0.7; return [[-h, -h], [h, -h], [h, h], [-h, h]]; }
    if (kind === 'plate') { const w = R * 0.16, h = R * 0.95; return [[-w, -h], [w, -h], [w, h], [-w, h]]; }
    const taper = kind === 'streamline' ? 0.8 : 0.45;
    const n = 36;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const x = 1 - (2 * i) / n;
      pts.push([x * s * R, R * Math.sqrt(Math.max(0, 1 - x * x)) * (x > 0 ? 1 - taper * x : 1)]);
    }
    for (let i = 1; i <= n; i++) {
      const x = -1 + (2 * i) / n;
      pts.push([x * s * R, -R * Math.sqrt(Math.max(0, 1 - x * x)) * (x > 0 ? 1 - taper * x : 1)]);
    }
    return pts;
  }

  function drawBody() {
    const pts = bodyPoints();
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      toScreen(x / st.s, y, a);
      if (i === 0) ctx.moveTo(a.x, a.y); else ctx.lineTo(a.x, a.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#fbf8f0';
    ctx.fill();
    ctx.lineWidth = Math.max(2, scale * 0.05);
    ctx.strokeStyle = '#123f3b';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 大迎角时，机翼上方的气流提前“脱开”：半透明色块 + 卷曲的涡线
  function drawSeparation() {
    const { s, R, stall } = st;
    const sepFrac = 0.74 - 0.52 * stall;
    const x0 = -1 + 2 * sepFrac;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const xr = x0 + (1 - x0) * (i / 12);
      const yr = R * Math.sqrt(Math.max(0, 1 - xr * xr)) * (xr > 0 ? 1 - 0.45 * xr : 1);
      pts.push([xr * s * R, yr]);
    }
    const bulge = R * (0.35 + 1.15 * stall);
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const u = i / 12;
      toScreen(x / s, y + bulge * Math.sin(u * Math.PI) * (0.3 + 0.7 * u), a);
      if (i === 0) ctx.moveTo(a.x, a.y); else ctx.lineTo(a.x, a.y);
    });
    for (let i = pts.length - 1; i >= 0; i--) {
      toScreen(pts[i][0] / s, pts[i][1], a);
      ctx.lineTo(a.x, a.y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(181, 70, 42, ${0.12 + 0.2 * stall})`;
    ctx.fill();

    ctx.strokeStyle = `rgba(181, 70, 42, ${0.35 + 0.3 * stall})`;
    ctx.lineWidth = Math.max(1.2, scale * 0.022);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = 0.18 + i * 0.28;
      const idx = Math.min(11, Math.round(u * 12));
      const [, y] = pts[idx];
      const r = R * (0.16 + 0.12 * stall);
      const ph = tNow * 1.1 + i * 2.1;
      toScreen(pts[idx][0] / s, y + bulge * (0.42 + 0.5 * u), a);
      ctx.beginPath();
      ctx.arc(a.x + Math.sin(ph) * scale * 0.06, a.y, r * scale * 0.6, ph * 0.6, ph * 0.6 + Math.PI * 1.4);
      ctx.stroke();
    }
  }

  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    tNow = now / 1000;
    const U = (3.2 * st.speed) / st.s;
    const ca = Math.cos(st.alpha), sa = Math.sin(st.alpha);
    const hw = W / scale / 2 + 0.5, hh = H / scale / 2 + 0.5;
    const wakeX = 0.15 * st.s;
    const stalled = st.kind === 'airfoil' && st.stall > 0.01;
    const sepX = stalled ? (-1 + 2 * (0.74 - 0.52 * st.stall)) * st.s * st.R : 0;

    ctx.clearRect(0, 0, W, H);
    if (reseed) { reseed = false; for (const p of parts) spawn(p, true); }
    for (const p of parts) {
      const xb = st.s * p.X;
      const xa = xb * ca + p.Y * sa;
      const ya = -xb * sa + p.Y * ca;
      if (xa > hw || Math.abs(ya) > hh) { spawn(p, false); continue; }
      vel(p.X, p.Y, v);
      let ux = v.x * U, uy = v.y * U;
      if (st.turb > 0 && xa > wakeX && Math.abs(ya) < st.R * 1.5) {
        const k = st.turb * clamp(((xa - wakeX) * 2) / st.s);
        ux *= 1 - 0.45 * k;
        uy += (Math.random() * 2 - 1) * 1.8 * st.speed * k;
        p.wake += dt;
        if (p.wake > 1.5) { spawn(p, false); continue; }
      } else {
        p.wake = Math.max(0, p.wake - dt);
      }
      if (stalled && xa > sepX && xa < st.s * st.R * 2.6 && ya > 0 && ya < st.R * 3.2) {
        const k = st.stall * (1 - Math.min(1, ya / (st.R * 3.2)) * 0.45);
        uy += (0.4 + Math.random() * 1.3) * 2.0 * st.speed * k;
        ux *= 1 - 0.3 * k;
        p.wake += dt * 0.6;
      }
      p.X += ux * dt;
      p.Y += uy * dt;
      toScreen(p.X, p.Y, a);
      const sp = Math.hypot(v.x, v.y) * st.speed;
      const hot = clamp((sp - 0.85) / 0.75);
      ctx.strokeStyle = `rgba(${Math.round(18 + hot * 163)},${Math.round(63 + hot * 7)},${Math.round(59 - hot * 17)},${0.55 + hot * 0.35})`;
      ctx.lineWidth = Math.max(1.5, scale * 0.038);
      ctx.lineCap = 'round';
      const t = p.t;
      for (let i = t.length - 2; i >= 2; i -= 2) { t[i] = t[i - 2]; t[i + 1] = t[i - 1]; }
      t[0] = a.x; t[1] = a.y;
      ctx.beginPath();
      ctx.moveTo(t[t.length - 2], t[t.length - 1]);
      for (let i = t.length - 4; i >= 0; i -= 2) ctx.lineTo(t[i], t[i + 1]);
      ctx.stroke();
    }
    if (stalled) drawSeparation();
    drawBody();
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, Math.round(rect.width));
    H = Math.max(160, Math.round(rect.height));
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2;
    cy = H / 2;
    scale = W / 12;
    parts.forEach(resetTrail);
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  for (let i = 0; i < N; i++) { const p = { lane: i % LANES }; spawn(p, true); parts.push(p); }
  raf = requestAnimationFrame(frame);

  return {
    set(patch) {
      const before = `${st.kind}|${st.s}|${st.R}`;
      Object.assign(st, patch);
      if (`${st.kind}|${st.s}|${st.R}` !== before) reseed = true;
    },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
