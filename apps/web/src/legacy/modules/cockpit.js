/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 驾驶舱体验：亲手把飞机开上蓝天
import { ICON, makeScope, $, $$, clamp, rad, deg, bindRange, toast } from '../utils.js';
import { update } from '../store.js';
import { sfx } from '../sfx.js';

const GOAL = 300;
const TEMPLATE = `
<div class="page cockpit">
  <div class="page-head">
    <div>
      <span class="page-tag">驾驶舱体验</span>
      <h1>现在，你是机长</h1>
      <p>推油门、加速、拉杆——把这架飞机开到 ${GOAL} 米高。不用怕，飞机很听话，飞歪了也可以重新来。飞行参数为简化演示。</p>
    </div>
    <div class="s3d-progress"><span class="badge badge-sun">任务：飞到 ${GOAL} 米</span></div>
  </div>

  <div class="cockpit-layout">
    <div class="cockpit-view">
      <canvas id="cockpit-canvas" aria-label="驾驶舱风挡外的景色"></canvas>
      <div class="cockpit-hud" id="cockpit-hud"></div>
      <div class="cockpit-keys">
        <button class="key" data-key="left">${ICON.left}左压</button>
        <button class="key" data-key="up">${ICON.up}拉杆</button>
        <button class="key" data-key="down">${ICON.down}推杆</button>
        <button class="key" data-key="right">右压${ICON.right}</button>
      </div>
    </div>

    <aside class="cockpit-side">
      <div class="inst-grid" id="inst-grid"></div>
      <div class="card cockpit-ctl">
        <div class="field">
          <label for="thr">油门 <output id="thr-out">0%</output></label>
          <input type="range" id="thr" min="0" max="100" value="0">
        </div>
        <div class="row">
          <button class="btn btn-sm btn-primary" data-act="start">${ICON.play}开始起飞</button>
          <button class="btn btn-sm" data-act="reset">${ICON.refresh}重新来</button>
          <span class="spacer"></span>
          <span class="hint">键盘：↑↓ 油门 · ←→ 压坡度 · W/S 拉推杆</span>
        </div>
      </div>
      <div class="note"><span class="note-icon">${ICON.bulb}</span><span id="cockpit-tip">先把油门推到最大，等速度超过 260 千米/时，再按住“拉杆”。</span></div>
    </aside>
  </div>
</div>`;

const INSTRUMENTS = [
  { id: 'spd', label: '空速', unit: '千米/时' },
  { id: 'alt', label: '高度', unit: '米' },
  { id: 'hdg', label: '航向', unit: '度' },
];

const CLOUDS = Array.from({ length: 26 }, (_, i) => ({
  x: ((i * 7919) % 4000) - 2000,
  z: ((i * 104729) % 4000) - 2000,
  alt: 260 + ((i * 31) % 420),
  s: 26 + ((i * 17) % 34),
}));

let scope = null;

function dialSvg(id, label, unit) {
  const ticks = Array.from({ length: 9 }, (_, i) => {
    const a = (-135 + i * 33.75) * (Math.PI / 180);
    const x1 = 60 + Math.sin(a) * 44, y1 = 60 - Math.cos(a) * 44;
    const x2 = 60 + Math.sin(a) * 50, y2 = 60 - Math.cos(a) * 50;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  }).join('');
  return `
    <div class="inst">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" class="inst-face"/>
        <g class="inst-ticks">${ticks}</g>
        <g class="inst-needle" id="${id}-needle"><line x1="60" y1="66" x2="60" y2="16"/></g>
        <circle cx="60" cy="60" r="5.5" class="inst-hub"/>
      </svg>
      <b class="inst-val" id="${id}-val">0</b>
      <span class="inst-label">${label}<small>${unit}</small></span>
    </div>`;
}

export default {
  id: 'cockpit',
  title: '驾驶舱',
  icon: 'gauge',

  render(container) {
    scope = makeScope();
    container.innerHTML = TEMPLATE;

    const canvas = $('#cockpit-canvas', container);
    const ctx = canvas.getContext('2d');
    const hud = $('#cockpit-hud', container);
    const thrInput = $('#thr', container);
    const thrOut = $('#thr-out', container);
    const tip = $('#cockpit-tip', container);
    hud.innerHTML = '<span>高度 <b id="hud-alt">0</b> 米</span><span>速度 <b id="hud-spd">0</b> 千米/时</span>';
    const hudAlt = $('#hud-alt', hud);
    const hudSpd = $('#hud-spd', hud);
    $('#inst-grid', container).innerHTML = `
      ${INSTRUMENTS.map((i) => dialSvg(i.id, i.label, i.unit)).join('')}
      <div class="inst">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <clipPath id="adi-clip"><circle cx="60" cy="60" r="52"/></clipPath>
          <g clip-path="url(#adi-clip)">
            <g id="adi-hor">
              <rect x="-60" y="-120" width="240" height="180" fill="#4e7d74"/>
              <rect x="-60" y="60" width="240" height="180" fill="#8a6b4a"/>
              <line x1="-60" y1="60" x2="180" y2="60" stroke="#fff" stroke-width="2"/>
            </g>
          </g>
          <circle cx="60" cy="60" r="52" class="inst-face none"/>
          <path d="M30 60h18l6 8 6-8h18" class="adi-mark" fill="none"/>
        </svg>
        <b class="inst-val" id="adi-val">0°</b>
        <span class="inst-label">姿态<small>俯仰</small></span>
      </div>
      <div class="inst bars">
        <div class="bar"><span>升降率</span><div class="bar-track"><i id="vs-fill"></i></div><b id="vs-val">0</b></div>
        <div class="bar"><span>推力</span><div class="bar-track"><i id="th-fill"></i></div><b id="th-val">0%</b></div>
      </div>`;

    const el = {
      spd: { needle: $('#spd-needle', container), val: $('#spd-val', container) },
      alt: { needle: $('#alt-needle', container), val: $('#alt-val', container) },
      hdg: { needle: $('#hdg-needle', container), val: $('#hdg-val', container) },
      adi: $('#adi-hor', container),
      adiVal: $('#adi-val', container),
      vsFill: $('#vs-fill', container),
      vsVal: $('#vs-val', container),
      thFill: $('#th-fill', container),
      thVal: $('#th-val', container),
    };
    el.vsFill.style.bottom = '50%';
    el.thFill.style.bottom = '50%';

    const st = {
      v: 0, alt: 0, pitch: 0, roll: 0, hdg: 0, gamma: 0, vs: 0, thr: 0,
      x: -420, z: 0, running: false, done: false,
    };
    const keys = { left: false, right: false, up: false, down: false };
    let W = 0, H = 0;

    const reset = () => {
      Object.assign(st, { v: 0, alt: 0, pitch: 0, roll: 0, hdg: 0, gamma: 0, vs: 0, thr: 0, x: -420, z: 0, running: false, done: false });
      thrInput.value = 0;
      thrOut.textContent = '0%';
      thrInput.style.setProperty('--fill', '0%');
      tip.textContent = '先把油门推到最大，等速度超过 260 千米/时，再按住“拉杆”。';
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(200, Math.round(r.width));
      H = Math.max(180, Math.round(r.height));
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    scope.add(() => ro.disconnect());

    function physics(dt) {
      const pitchCmd = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
      const rollCmd = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const targetPitch = pitchCmd > 0 ? rad(12) : pitchCmd < 0 ? rad(-8) : 0;
      st.pitch += (targetPitch - st.pitch) * Math.min(1, dt * 1.6);
      st.roll += (rollCmd * rad(28) - st.roll) * Math.min(1, dt * 2.2);
      st.hdg += ((9.8 * Math.tan(st.roll)) / Math.max(st.v, 40)) * dt * 1.6;

      const drag = 0.00042 * st.v * st.v + (st.alt <= 0 ? 0.5 : 0);
      const acc = st.thr * 8.5 - drag - 9.8 * Math.sin(st.gamma);
      st.v = Math.max(0, st.v + acc * dt);

      const lift = 9.8 * (st.v / 72) ** 2 * (0.72 + 5.2 * Math.max(0, st.pitch + rad(2)));
      if (st.alt <= 0 && lift > 9.8) st.alt = 0.05;
      let targetGamma = st.alt > 0 ? st.pitch : 0;
      if (st.alt > 0 && lift < 9.8) targetGamma -= (1 - lift / 9.8) * 0.6;
      st.gamma += (targetGamma - st.gamma) * Math.min(1, dt * 1.4);
      st.vs = st.v * Math.sin(st.gamma);
      st.alt += st.vs * dt;
      if (st.alt <= 0) { st.alt = 0; st.vs = 0; st.gamma = Math.max(0, st.gamma); }

      st.x += st.v * Math.cos(st.hdg) * dt;
      st.z += st.v * Math.sin(st.hdg) * dt;

      if (!st.done && st.alt >= GOAL) {
        st.done = true;
        update((s) => { s.simTookOff = true; });
        sfx.star();
        toast(`起飞成功！你把飞机开到了 ${GOAL} 米高`, { type: 'star', icon: ICON.star, ms: 3600 });
      }
      if (st.done) tip.textContent = '太棒了！你已经飞到 300 米高。松开拉杆，试试左右压坡度，看看飞机怎么转弯。';
      else if (st.alt > 0 && st.v < 50) tip.textContent = '速度太慢了，飞机要掉高度了——快把油门推大一点！';
      else if (st.alt <= 0 && st.v > 62) tip.textContent = '速度够了！按住“拉杆”，让机头抬起来。';
      else if (st.alt > 20) tip.textContent = `继续爬升！目标 ${GOAL} 米，现在 ${Math.round(st.alt)} 米。`;
      else tip.textContent = '先把油门推到最大，等速度超过 260 千米/时，再按住“拉杆”。';
    }

    const q1 = {}, q2 = {}, q3 = {}, q4 = {};
    const NEAR = 5;

    function draw() {
      const f = H * 0.95;
      const hc = st.alt + 2.2;

      // 先铺满整块画布，再画地面；滚转时四角不会露出旧画面
      // 云桥适配：天空用平涂航图色，不用渐变
      
      
      
      ctx.fillStyle = '#dce8e2';
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-st.roll);
      ctx.translate(0, st.pitch * f);

      
      
      
      
      ctx.fillStyle = '#e6e1d4';
      ctx.fillRect(-W * 3, 0, W * 6, H * 3);
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.fillRect(-W * 3, -1.5, W * 6, 3);

      const ch = Math.cos(st.hdg), sh = Math.sin(st.hdg);
      const proj = (wx, wz, wy, out) => {
        const dx = wx - st.x, dz = wz - st.z;
        out.fwd = dx * ch + dz * sh;
        if (out.fwd < NEAR) { out.ok = false; return out; }
        const right = -dx * sh + dz * ch;
        out.x = (right / out.fwd) * f;
        out.y = ((hc - wy) / out.fwd) * f;
        out.ok = Math.abs(out.x) < 12000 && Math.abs(out.y) < 12000;
        return out;
      };
      // 近平面外的四边形整块丢弃：否则除以接近 0 的深度会画出铺满屏幕的白色巨块
      const quad = (ax, az, bx, bz, cx, cz, dx, dz, fill) => {
        proj(ax, az, 0, q1); proj(bx, bz, 0, q2); proj(cx, cz, 0, q3); proj(dx, dz, 0, q4);
        if (!q1.ok || !q2.ok || !q3.ok || !q4.ok) return;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.lineTo(q3.x, q3.y); ctx.lineTo(q4.x, q4.y);
        ctx.closePath(); ctx.fill();
      };

      // 跑道：沿世界 X 轴，x=-600…1000，宽 36 米
      for (let x = -600; x < 1000; x += 40) {
        quad(x, -18, x, 18, x + 40, 18, x + 40, -18, '#5e645f');
      }
      for (let x = -600; x < 1000; x += 30) {
        quad(x, -0.6, x, 0.6, x + 15, 0.6, x + 15, -0.6, '#ffffff');
      }
      for (let x = -600; x < 1000; x += 60) {
        quad(x, -17.2, x, -16.6, x + 60, -16.6, x + 60, -17.2, '#f4f0e6');
        quad(x, 16.6, x, 17.2, x + 60, 17.2, x + 60, 16.6, '#f4f0e6');
      }
      [-600, 1000].forEach((end) => {
        const x0 = end < 0 ? end + 4 : end - 14;
        for (let i = 0; i < 8; i++) {
          const z = -15 + i * 4;
          quad(x0, z, x0, z + 2, x0 + 10, z + 2, x0 + 10, z, '#ffffff');
        }
      });

      // 云
      for (const c of CLOUDS) {
        proj(c.x, c.z, c.alt, q1);
        if (!q1.ok || q1.fwd < 40 || q1.fwd > 2600) continue;
        const r = (c.s / q1.fwd) * f;
        if (Math.abs(q1.x) > W * 2 || Math.abs(q1.y) > H * 2) continue;
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath();
        ctx.ellipse(q1.x, q1.y, r * 2.2, r, 0, 0, Math.PI * 2);
        ctx.ellipse(q1.x + r * 1.2, q1.y - r * 0.5, r * 1.4, r * 0.8, 0, 0, Math.PI * 2);
        ctx.ellipse(q1.x - r * 1.3, q1.y - r * 0.3, r * 1.2, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 机头
      ctx.fillStyle = '#161a1b';
      ctx.beginPath();
      ctx.moveTo(W * 0.18, H);
      ctx.quadraticCurveTo(W * 0.5, H * 0.82, W * 0.82, H);
      ctx.closePath();
      ctx.fill();
    }

    function paintInstruments() {
      const kmh = st.v * 3.6;
      const set = (id, value, min, max, text) => {
        const k = clamp((value - min) / (max - min));
        el[id].needle.setAttribute('transform', `rotate(${(-135 + k * 270).toFixed(1)} 60 60)`);
        el[id].val.textContent = text;
      };
      set('spd', kmh, 0, 400, Math.round(kmh));
      set('alt', st.alt, 0, 600, Math.round(st.alt));
      set('hdg', deg(st.hdg) % 360, 0, 360, Math.round(((deg(st.hdg) % 360) + 360) % 360));
      el.adi.setAttribute('transform', `rotate(${(-deg(st.roll)).toFixed(1)} 60 60) translate(0 ${(deg(st.pitch) * 1.6).toFixed(1)})`);
      el.adiVal.textContent = `${Math.round(deg(st.pitch))}°`;
      const vs = clamp(st.vs / 20, -1, 1);
      el.vsFill.style.height = `${Math.abs(vs) * 50}%`;
      el.vsFill.style.bottom = vs >= 0 ? '50%' : `${50 - Math.abs(vs) * 50}%`;
      el.vsVal.textContent = `${st.vs >= 0 ? '+' : ''}${Math.round(st.vs)}`;
      el.thFill.style.height = `${st.thr * 50}%`;
      el.thVal.textContent = `${Math.round(st.thr * 100)}%`;
      const altTxt = String(Math.round(st.alt)), spdTxt = String(Math.round(kmh));
      if (hudAlt.textContent !== altTxt) hudAlt.textContent = altTxt;
      if (hudSpd.textContent !== spdTxt) hudSpd.textContent = spdTxt;
    }

    let last = performance.now();
    scope.raf((now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (st.running) physics(dt);
      draw();
      paintInstruments();
    });

    bindRange(thrInput, (v) => {
      st.thr = v / 100;
      thrOut.textContent = `${v}%`;
      if (v > 0 && !st.running) st.running = true;
    });

    scope.on(container, 'click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'start') { st.running = true; sfx.click(); tip.textContent = '推油门！把滑块拉到最右边。'; }
      if (act.dataset.act === 'reset') { reset(); sfx.click(); }
    });

    const hold = (key, on) => { keys[key] = on; };
    $$('[data-key]', container).forEach((b) => {
      const k = b.dataset.key;
      scope.on(b, 'pointerdown', () => { hold(k, true); if (!st.running) st.running = true; });
      scope.on(b, 'pointerup', () => hold(k, false));
      scope.on(b, 'pointerleave', () => hold(k, false));
      scope.on(b, 'pointercancel', () => hold(k, false));
    });
    const keyMap = { ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', ArrowUp: 'thr+', ArrowDown: 'thr-' };
    scope.on(window, 'keydown', (e) => {
      const k = keyMap[e.code];
      if (!k) return;
      e.preventDefault();
      if (k === 'thr+' || k === 'thr-') {
        const v = clamp(+thrInput.value + (k === 'thr+' ? 4 : -4), 0, 100);
        thrInput.value = v;
        thrInput.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      hold(k, true);
    });
    scope.on(window, 'keyup', (e) => { const k = keyMap[e.code]; if (k && keys[k] !== undefined) hold(k, false); });
    scope.on(window, 'blur', () => { keys.left = keys.right = keys.up = keys.down = false; });
  },

  destroy() {
    if (scope) { scope.dispose(); scope = null; }
  },
};
