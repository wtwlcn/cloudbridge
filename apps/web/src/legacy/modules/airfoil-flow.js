/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 儒可夫斯基（Joukowski）翼型势流：共形映射 + 库塔条件 + 真实速度场
// 参考经典势流做法：
//   ζ 平面偏心圆  →  z = ζ + a²/ζ  →  带尖后缘的翼型
//   复势 W = U[(ζ-ζ0)e^{-iα} + R²/(ζ-ζ0)·e^{iα}] + iΓ/(2π)·ln(ζ-ζ0)
//   库塔条件 Γ = 4πUR·sin(α+β)，β = asin(圆心高度/R)
//   物理速度 = conj(dW/dζ / dz/dζ)
import { clamp } from '../utils.js';

const A = 1;
const Z0 = { x: -0.09, y: 0.1 };          // 圆心：实部控厚度，虚部控弯度
const R0 = Math.hypot(A - Z0.x, Z0.y);    // 圆半径，保证圆经过 ζ = a（尖后缘）
const BETA = Math.asin(Z0.y / R0);
const A2 = A * A;
const N = 180;
const LANES = 18;
const TRAIL = 24;
const SH = buildShape();

function mapZ(zx, zy, out) {
  const r2 = zx * zx + zy * zy || 1e-9;
  out.x = zx + A2 * zx / r2;
  out.y = zy - A2 * zy / r2;
}

function buildShape() {
  const M = 260;
  const upper = [];
  const lower = [];
  for (let i = 0; i <= M; i++) {
    const th = -BETA + (Math.PI * i) / M;
    const zx = Z0.x + R0 * Math.cos(th);
    const zy = Z0.y + R0 * Math.sin(th);
    const r2 = zx * zx + zy * zy;
    upper.push({ x: zx + A2 * zx / r2, y: zy - A2 * zy / r2 });
  }
  for (let i = 0; i <= M; i++) {
    const th = Math.PI + (Math.PI * i) / M;
    const zx = Z0.x + R0 * Math.cos(th);
    const zy = Z0.y + R0 * Math.sin(th);
    const r2 = zx * zx + zy * zy;
    lower.push({ x: zx + A2 * zx / r2, y: zy - A2 * zy / r2 });
  }
  const outline = upper.concat(lower.slice(1));
  const xTE = 2 * A;
  const xLE = Math.min(...upper.map((p) => p.x));
  const chord = xTE - xLE;
  const midX = (xLE + xTE) / 2;
  const up = upper.slice().sort((a, b) => a.x - b.x);
  const LUT = 256;
  const yUpper = new Float32Array(LUT + 1);
  for (let i = 0; i <= LUT; i++) {
    const x = xLE + (chord * i) / LUT;
    yUpper[i] = interpY(up, x);
  }
  return { outline, xLE, xTE, chord, midX, yUpper };
}

function interpY(pts, x) {
  if (x <= pts[0].x) return pts[0].y;
  if (x >= pts[pts.length - 1].x) return pts[pts.length - 1].y;
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].x < x) lo = mid; else hi = mid;
  }
  const a = pts[lo], b = pts[hi];
  const t = (x - a.x) / (b.x - a.x || 1);
  return a.y + (b.y - a.y) * t;
}

function upperAt(x) {
  const t = (x - SH.xLE) / SH.chord;
  if (t < 0 || t > 1) return null;
  const f = t * (SH.yUpper.length - 1);
  const i = Math.min(SH.yUpper.length - 2, Math.floor(f));
  return SH.yUpper[i] + (SH.yUpper[i + 1] - SH.yUpper[i]) * (f - i);
}

export function createAirfoilFlow(canvas) {
  const ctx = canvas.getContext('2d');
  const st = { alpha: (8 * Math.PI) / 180, speed: 1, stall: 0 };
  let W = 0, H = 0, S = 80, cx = 0, cy = 0;
  let ca = Math.cos(st.alpha), sa = Math.sin(st.alpha);
  let U = 2.3, gamma = 0;
  let alive = true, raf = 0, last = 0, tNow = 0;
  const parts = [];
  const V = { x: 0, y: 0, sp: 0 };
  const P = { x: 0, y: 0 };

  // 观察视角：把来流转正，翼型自然呈现抬头
  function project(zx, zy, out) {
    const dx = zx - SH.midX, dy = zy;
    const xr = dx * ca + dy * sa;
    const yr = -dx * sa + dy * ca;
    out.x = cx + xr * S;
    out.y = cy - yr * S;
    return out;
  }

  // 物理平面速度：先反变换到 ζ，再求 dW/dz = (dW/dζ)/(dz/dζ)，最后取共轭
  function field(px, py, out) {
    const wr = px * px - py * py - 4 * A2;
    const wi = 2 * px * py;
    const m = Math.hypot(wr, wi);
    const sr = Math.sqrt(Math.max(0, (m + wr) / 2));
    const si = (wi < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (m - wr) / 2));
    let zx = (px + sr) / 2, zy = (py + si) / 2;
    const bx = (px - sr) / 2, by = (py - si) / 2;
    if (bx * bx + by * by > zx * zx + zy * zy) { zx = bx; zy = by; }
    const dx = zx - Z0.x, dy = zy - Z0.y;
    const r2 = Math.max(dx * dx + dy * dy, R0 * R0 * 0.9996);
    const p = dx * dx - dy * dy, q = 2 * dx * dy;
    const den = p * p + q * q || 1e-12;
    const t2re = (R0 * R0) * (ca * p + sa * q) / den;
    const t2im = (R0 * R0) * (sa * p - ca * q) / den;
    const g = gamma / (2 * Math.PI * r2);
    const dwx = U * (ca - t2re) + g * dy;
    const dwy = U * (-sa - t2im) + g * dx;
    const qr = zx * zx - zy * zy, qi = 2 * zx * zy;
    const qd = qr * qr + qi * qi || 1e-12;
    const dzre = 1 - A2 * qr / qd;
    const dzi = A2 * qi / qd;
    const vd = dzre * dzre + dzi * dzi;
    if (vd < 2e-4) { out.x = 0; out.y = 0; out.sp = 0; return; }
    const ure = (dwx * dzre + dwy * dzi) / vd;
    const uim = (dwy * dzre - dwx * dzi) / vd;
    out.x = ure;
    out.y = -uim;
    const sp = Math.hypot(out.x, out.y);
    const cap = 6 * U;
    if (sp > cap) { out.x *= cap / sp; out.y *= cap / sp; out.sp = cap; }
    else out.sp = sp;
  }

  function resetTrail(p) {
    p.t = new Array(TRAIL * 2);
    for (let i = 0; i < TRAIL; i++) { p.t[i * 2] = p.x; p.t[i * 2 + 1] = p.y; }
  }

  function spawn(p, anywhere) {
    const yHalf = (H / 2) / S + 0.5;
    const gap = (2 * yHalf) / LANES;
    const y = -yHalf + (p.lane + 0.5) * gap + (Math.random() - 0.5) * gap * 0.25;
    const inlet = -(W / 2) / S - 0.5;
    const x = anywhere
      ? SH.xLE - 2.4 + Math.random() * (W / S + 1.5)
      : inlet - p.phase * 2.2 - Math.random() * 0.15;
    p.x = x;
    p.y = y;
    p.idle = 0;
    resetTrail(p);
  }

  function drawBody() {
    const pts = SH.outline;
    ctx.beginPath();
    pts.forEach((p, i) => {
      project(p.x, p.y, P);
      if (i) ctx.lineTo(P.x, P.y); else ctx.moveTo(P.x, P.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#fbf8f0';
    ctx.fill();
    ctx.lineWidth = Math.max(2, S * 0.05);
    ctx.strokeStyle = '#123f3b';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 失速后的分离区（经验示意，叠加在势流之上）
  function drawStall() {
    const stall = st.stall;
    const sepFrac = 0.76 - 0.5 * stall;
    const sepX = SH.xLE + sepFrac * SH.chord;
    const bubbleH = SH.chord * (0.1 + 0.13 * stall);
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const x = sepX + (SH.xTE - sepX) * u;
      const y = upperAt(x) ?? 0;
      const lift = bubbleH * Math.pow(Math.sin(Math.PI * u), 0.8) * (0.25 + 0.75 * u);
      project(x, y + lift, P);
      pts.push([P.x, P.y]);
    }
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = 14; i >= 0; i--) {
      const u = i / 14;
      const x = sepX + (SH.xTE - sepX) * u;
      project(x, upperAt(x) ?? 0, P);
      ctx.lineTo(P.x, P.y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(181, 70, 42, ${0.12 + 0.2 * stall})`;
    ctx.fill();

    ctx.strokeStyle = `rgba(181, 70, 42, ${0.4 + 0.3 * stall})`;
    ctx.lineWidth = Math.max(1.3, S * 0.02);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = 0.24 + i * 0.24;
      const x = sepX + (SH.xTE - sepX) * u;
      const y = (upperAt(x) ?? 0) + bubbleH * (0.32 + 0.3 * u);
      project(x, y, P);
      const r = bubbleH * (0.16 + 0.1 * stall) * S;
      const ph = tNow * 1.6 + i * 2.1;
      ctx.beginPath();
      ctx.arc(P.x + Math.sin(ph) * 4, P.y, r, ph, ph + Math.PI * 1.4);
      ctx.stroke();
    }
    project(sepX, upperAt(sepX) ?? 0, P);
    ctx.fillStyle = '#b5462a';
    ctx.beginPath();
    ctx.arc(P.x, P.y, Math.max(3, S * 0.034), 0, Math.PI * 2);
    ctx.fill();
  }

  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    tNow = now / 1000;
    ca = Math.cos(st.alpha);
    sa = Math.sin(st.alpha);
    U = 2.3 * st.speed;
    gamma = 4 * Math.PI * U * R0 * Math.sin(st.alpha + BETA) * (1 - 0.5 * st.stall);
    const stall = st.stall;
    const sepX = SH.xLE + (0.76 - 0.5 * stall) * SH.chord;
    const bubbleH = SH.chord * (0.1 + 0.13 * stall);

    ctx.clearRect(0, 0, W, H);

    for (const p of parts) {
      field(p.x, p.y, V);
      let vx = V.x, vy = V.y;
      if (stall > 0.01) {
        const yU = upperAt(p.x);
        if (yU !== null && p.x > sepX) {
          const h = (p.y - yU) / bubbleH;
          if (h > 0 && h < 1.6) {
            const k = stall * clamp(1 - Math.abs(h - 0.45) / 1.2);
            vx *= 1 - 0.45 * k;
            vy += (0.4 + Math.random() * 0.7) * k * U;
            const vcx = sepX + 0.55 * (SH.xTE - sepX);
            const vcy = (upperAt(vcx) ?? 0) + bubbleH * 0.55;
            const ddx = p.x - vcx, ddy = p.y - vcy;
            const rr = ddx * ddx + ddy * ddy + 0.03;
            const sv = 0.9 * k * U * bubbleH;
            vx += sv * ddy / rr;
            vy -= sv * ddx / rr;
          }
        }
      }
      p.x += vx * dt;
      p.y += vy * dt;
      const moving = Math.hypot(vx, vy) > 0.06 * U;
      p.idle = moving ? 0 : p.idle + dt;

      project(p.x, p.y, P);
      if (P.x > W + 80 || P.y < -120 || P.y > H + 120 || p.x > SH.xTE + 2.8 || p.idle > 1.4) {
        spawn(p, false);
        continue;
      }

      const t = p.t;
      for (let i = t.length - 2; i >= 2; i -= 2) { t[i] = t[i - 2]; t[i + 1] = t[i - 1]; }
      t[0] = p.x;
      t[1] = p.y;

      const hot = clamp((V.sp / U - 0.72) / 0.7);
      ctx.strokeStyle = `rgba(${Math.round(18 + hot * 163)},${Math.round(63 + hot * 7)},${Math.round(59 - hot * 17)},${0.55 + hot * 0.35})`;
      ctx.lineWidth = Math.max(1.4, S * 0.032);
      ctx.lineCap = 'round';
      project(t[t.length - 2], t[t.length - 1], P);
      ctx.beginPath();
      ctx.moveTo(P.x, P.y);
      for (let i = t.length - 4; i >= 0; i -= 2) { project(t[i], t[i + 1], P); ctx.lineTo(P.x, P.y); }
      ctx.stroke();
    }

    if (stall > 0.02) drawStall();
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
    S = Math.min(W / 9.8, H / 3.5);
    parts.forEach(resetTrail);
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const perLane = Math.ceil(N / LANES);
  for (let i = 0; i < N; i++) {
    const p = { lane: i % LANES, phase: Math.floor(i / LANES) / perLane };
    spawn(p, true);
    parts.push(p);
  }
  raf = requestAnimationFrame(frame);

  return {
    set(patch) { Object.assign(st, patch); },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
