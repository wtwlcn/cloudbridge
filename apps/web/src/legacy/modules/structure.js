/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 飞机构造：可旋转 / 缩放 / 平移的 3D 探索页
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildAirplane, GROUND_Y } from './airplane.js';
import { PARTS, PART_MAP } from '../data/parts.js';
import { ICON, makeScope, clamp, lerp, rad, $, $$ } from '../utils.js';
import { update, addTo, getState } from '../store.js';
import { sfx } from '../sfx.js';

// 每个视角给出观察方向和需要装进画面的范围（宽、高的一半，单位：米），距离按画面比例自动算
const VIEWS = {
  iso: { dir: [0.62, 0.26, 0.74], target: [0, 0.6, 0], fit: [28, 12.5], name: '默认' },
  side: { dir: [0, 0.05, 1], target: [0, 0.6, 0], fit: [22, 9], name: '侧视' },
  front: { dir: [1, 0.06, 0.002], target: [0, 0.6, 0], fit: [20, 9], name: '正视' },
  top: { dir: [0, 1, 0.002], target: [0, 0, 0], fit: [23, 23], name: '俯视' },
  rear: { dir: [-0.92, 0.2, 0.34], target: [-3, 1.5, 0], fit: [21, 11], name: '后视' },
  nose: { dir: [0.86, 0.2, 0.46], target: [14, 0.2, 0], fit: [9, 6], name: '机头' },
};

function fitDistance(camera, free, halfW, halfH) {
  const t = Math.tan(rad(camera.fov) / 2);
  return Math.max(halfH / (t * (free.h / free.fullH)), halfW / (t * camera.aspect));
}

function viewPose(v, camera, free) {
  const target = new THREE.Vector3(...v.target);
  const dir = new THREE.Vector3(...v.dir).normalize();
  return { pos: target.clone().addScaledVector(dir, fitDistance(camera, free, v.fit[0], v.fit[1])), target };
}

const DEMOS = {
  climb: { pitch: rad(9), elev: 1, ail: 0, rud: 0, text: '飞行员向后拉操纵杆 → 升降舵向上翘 → 机头抬起 → 飞机爬升' },
  dive: { pitch: rad(-8), elev: -1, ail: 0, rud: 0, text: '飞行员向前推操纵杆 → 升降舵向下压 → 机头低下 → 飞机下降' },
  left: { pitch: 0, elev: 0, ail: -1, rud: -0.7, text: '左副翼向上、右副翼向下 → 机身向左倾斜 → 飞机向左转弯' },
  right: { pitch: 0, elev: 0, ail: 1, rud: 0.7, text: '右副翼向上、左副翼向下 → 机身向右倾斜 → 飞机向右转弯' },
};

const TEMPLATE = `
<div class="page s3d">
  <div class="page-head">
    <div>
      <span class="page-tag">3D 互动</span>
      <h1>飞机构造探索</h1>
      <p>拖一拖、转一转，把这架客机拆开看个明白。点击飞机上的任何一个部件，它会告诉你自己的秘密。模型为科普示意，非真实飞机工程数据。</p>
    </div>
    <div class="s3d-progress">
      <span class="badge badge-sun">已认识 <b id="seen-count">0</b> / ${PARTS.length} 个部件</span>
    </div>
  </div>

  <div class="s3d-layout">
    <div class="s3d-stage" id="s3d-stage">
      <canvas id="s3d-canvas" aria-label="可交互的飞机三维模型"></canvas>
      <div class="s3d-labels" id="s3d-labels"></div>

      <div class="s3d-top">
        <div class="seg" id="view-seg" role="group" aria-label="视角">
          ${Object.entries(VIEWS).map(([k, v]) => `<button data-view="${k}"${k === 'iso' ? ' class="on"' : ''}>${v.name}</button>`).join('')}
        </div>
        <div class="s3d-iconbar">
          <button class="icon-btn" data-act="zoom-in" title="放大" aria-label="放大">${ICON.plus}</button>
          <button class="icon-btn" data-act="zoom-out" title="缩小" aria-label="缩小">${ICON.minus}</button>
          <button class="icon-btn" data-act="reset" title="复位视角" aria-label="复位视角">${ICON.target}</button>
          <button class="icon-btn" data-act="spin" title="自动旋转" aria-label="自动旋转">${ICON.refresh}</button>
        </div>
      </div>

      <div class="s3d-demo" id="s3d-demo" hidden>
        <b>操纵演示</b><span id="demo-text"></span>
      </div>

      <div class="s3d-bottom">
        <div class="s3d-panel">
          <span class="lbl">看飞机</span>
          <div class="seg" id="mode-seg" role="group" aria-label="显示方式">
            <button data-mode="solid" class="on">外观</button>
            <button data-mode="xray">X 光</button>
            <button data-mode="cut">剖面</button>
          </div>
          <button class="chip on" data-toggle="labels">${ICON.tag}<span>部件标签</span></button>
          <button class="chip" data-toggle="flaps">${ICON.layers}<span>放下襟翼</span></button>
          <button class="chip on" data-toggle="gear">${ICON.down}<span>起落架</span></button>
        </div>
        <div class="s3d-panel">
          <span class="lbl">拆开看</span>
          <input type="range" id="explode" min="0" max="100" value="0" style="--fill:0%" aria-label="爆炸视图">
          <span class="lbl">操纵演示</span>
          <div class="row" id="demo-btns">
            <button class="chip" data-demo="climb">爬升</button>
            <button class="chip" data-demo="dive">俯冲</button>
            <button class="chip" data-demo="left">左转</button>
            <button class="chip" data-demo="right">右转</button>
          </div>
        </div>
      </div>

      <div class="s3d-tip">${ICON.mouse}<span>左键拖动旋转 · 滚轮缩放 · 右键拖动平移 · 点击部件看讲解</span></div>
    </div>

    <aside class="s3d-side">
      <div id="part-card"></div>
      <div class="card parts-list">
        <div class="row" style="justify-content:space-between">
          <h3>部件清单</h3>
          <span class="hint">点名字可以快速找到它</span>
        </div>
        <div class="part-chips" id="part-chips"></div>
      </div>
    </aside>
  </div>
</div>`;

let scope = null;
let renderer = null;
let scene = null;

export default {
  id: 'structure',
  title: '飞机构造',
  icon: 'plane',

  render(container) {
    scope = makeScope();
    container.innerHTML = TEMPLATE;
    const stage = $('#s3d-stage', container);
    const canvas = $('#s3d-canvas', container);
    const labelLayer = $('#s3d-labels', container);
    const cardBox = $('#part-card', container);

    const st = {
      mode: 'solid', labels: true, spin: false, explode: 0, flaps: 0, gear: 1, demo: null,
      selected: null, hover: null, view: 'iso',
    };
    // 当前值（平滑过渡到目标值）
    const cur = { flaps: 0, gear: 1, elev: 0, ail: 0, rud: 0, roll: 0, pitch: 0, lift: 0, explode: 0 };

    let three = null;
    try {
      three = setupScene(canvas, stage, () => {
        if (!three || !st.view) return;
        const pose = viewPose(VIEWS[st.view], three.camera, three.free);
        three.camera.position.copy(pose.pos);
        three.controls.target.copy(pose.target);
        three.controls.update();
      });
    } catch (err) {
      console.error(err);
      stage.insertAdjacentHTML('beforeend', '<div class="s3d-fallback"><b>这台设备暂时无法显示 3D 模型</b><span>没关系，你仍然可以在右侧点开每个部件，读一读它的讲解。</span></div>');
    }

    /* ---------- 界面渲染 ---------- */
    const seen = () => getState().partsSeen;
    function renderChips() {
      const list = $('#part-chips', container);
      list.innerHTML = PARTS.map((p, i) => {
        const on = st.selected === p.id;
        const done = seen().includes(p.id);
        return `<button class="chip part-chip ${on ? 'on' : ''} ${done ? 'done' : ''}" data-part="${p.id}"><i>${i + 1}</i>${p.name}${done ? ICON.check : ''}</button>`;
      }).join('');
      $('#seen-count', container).textContent = seen().length;
    }

    function renderCard() {
      const p = st.selected ? PART_MAP[st.selected] : null;
      if (!p) {
        cardBox.innerHTML = `
          <div class="card part-card empty">
            <div class="empty-ill">${ICON.plane}</div>
            <h3>点一点飞机上的部件</h3>
            <p>每个部件都有自己的故事。你也可以试试下面的按钮：</p>
            <div class="row">
              <button class="btn btn-sm btn-primary" data-act="tour">${ICON.play}带我逛一圈</button>
              <button class="btn btn-sm" data-act="xray">${ICON.eye}看看肚子里面</button>
            </div>
          </div>`;
        return;
      }
      const idx = PARTS.findIndex((x) => x.id === p.id);
      cardBox.innerHTML = `
        <div class="card part-card">
          <div class="part-head">
            <span class="part-no">${String(idx + 1).padStart(2, '0')}</span>
            <div><h3>${p.name}</h3><small>${p.en}</small></div>
          </div>
          <p class="part-metaphor"><span class="q">像什么</span>${p.metaphor}</p>
          <div class="part-sec"><b>它做什么</b><p>${p.role}</p></div>
          <div class="part-sec fact"><b>小知识</b><p>${p.fact}</p></div>
          <div class="row">
            <button class="btn btn-sm" data-act="focus">${ICON.search}拉近看看</button>
            <button class="btn btn-sm btn-primary" data-act="next">下一个部件${ICON.right}</button>
          </div>
        </div>`;
    }

    function select(id, { focus = false } = {}) {
      if (id && !PART_MAP[id]) return;
      st.selected = id || null;
      applyHighlight();
      renderCard();
      renderChips();
      updateLabelState();
      if (id) {
        sfx.pop();
        update((s) => addTo(s.partsSeen, id));
        if (focus) focusPart(id);
      }
    }

    /* ---------- 3D 交互 ---------- */
    function applyHighlight() {
      if (!three) return;
      const hl = new THREE.Color(0xb5462a);
      for (const part of Object.values(three.plane.parts)) {
        const k = part.id === st.selected ? 0.55 : part.id === st.hover ? 0.28 : 0;
        part.materials.forEach((m) => {
          const base = m.userData.baseEmissive;
          m.emissive.copy(base);
          if (k) { m.emissive.r += hl.r * k; m.emissive.g += hl.g * k; m.emissive.b += hl.b * k; }
          m.emissiveIntensity = k ? Math.max(1, m.userData.baseIntensity) : m.userData.baseIntensity;
        });
      }
    }

    function pick(clientX, clientY) {
      if (!three) return null;
      const rect = canvas.getBoundingClientRect();
      three.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      three.raycaster.setFromCamera(three.pointer, three.camera);
      const hits = three.raycaster.intersectObjects(three.pickables, false);
      for (const h of hits) {
        const m = h.object;
        if (!visibleInTree(m)) continue;
        if (st.mode !== 'solid' && m.userData.shell) {
          if (st.mode === 'xray') continue;
          if (st.mode === 'cut' && three.clipPlane.distanceToPoint(h.point) < 0) continue;
        }
        let o = m;
        while (o && !o.userData.partId) o = o.parent;
        if (o) return o.userData.partId;
      }
      return null;
    }

    function visibleInTree(o) {
      while (o) { if (!o.visible) return false; o = o.parent; }
      return true;
    }

    function setMode(mode) {
      st.mode = mode;
      $$('#mode-seg button', container).forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
      if (!three) return;
      three.shellMats.forEach((m) => {
        const xray = mode === 'xray';
        m.transparent = xray;
        m.opacity = xray ? 0.16 : 1;
        m.depthWrite = !xray;
        m.clippingPlanes = mode === 'cut' ? [three.clipPlane] : null;
        m.needsUpdate = true;
      });
    }

    const FOCUS_DIRS = {
      flaps: [-0.45, 0.45, 0.77],
      ailerons: [-0.45, 0.45, 0.77],
      elevator: [-0.55, 0.4, 0.73],
      rudder: [-0.9, 0.25, 0.35],
    };

    function focusPart(id) {
      if (!three) return;
      clearViewMark();
      const part = three.plane.parts[id];
      if (!part) return;
      const box = new THREE.Box3().setFromObject(part.group);
      if (box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3());
      // 成对部件（襟翼、副翼、发动机…）的包围盒横跨机身两侧，用锚点对准其中一侧才拉得近
      const anchor = part.anchors[0];
      const center = anchor ? anchor.getWorldPosition(new THREE.Vector3()) : box.getCenter(new THREE.Vector3());
      const half = Math.max(size.x, size.y, size.z) * 0.26;
      const dist = Math.max(three.controls.minDistance + 1, fitDistance(three.camera, three.free, half, half));
      const dir = FOCUS_DIRS[id]
        ? new THREE.Vector3(...FOCUS_DIRS[id]).normalize()
        : three.camera.position.clone().sub(three.controls.target).normalize();
      tweenCamera(center.clone().addScaledVector(dir, dist), center);
    }

    function tweenCamera(pos, target) {
      if (!three) return;
      const from = { p: three.camera.position.clone(), t: three.controls.target.clone() };
      const to = { p: pos.clone(), t: target.clone() };
      const t0 = performance.now();
      const dur = 850;
      three.tween = (now) => {
        const k = clamp((now - t0) / dur);
        const e = k * k * (3 - 2 * k);
        three.camera.position.lerpVectors(from.p, to.p, e);
        three.controls.target.lerpVectors(from.t, to.t, e);
        if (k >= 1) three.tween = null;
      };
    }

    /* ---------- 标签 ---------- */
    let labels = [];
    if (three) {
      labels = PARTS.map((p, i) => {
        const part = three.plane.parts[p.id];
        const el = document.createElement('button');
        el.className = 's3d-label';
        el.dataset.part = p.id;
        el.innerHTML = `<i>${i + 1}</i><span>${p.name}</span>`;
        labelLayer.appendChild(el);
        return { el, anchors: part.anchors, id: p.id };
      });
      const v = new THREE.Vector3();
      scope.raf(() => {
        const w = stage.clientWidth, h = stage.clientHeight;
        const items = [];
        labels.forEach((L) => {
          L.shown = false;
          if (!st.labels) return;
          for (const a of L.anchors) {
            a.getWorldPosition(v);
            const dist = v.distanceTo(three.camera.position);
            v.project(three.camera);
            if (v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02) {
              items.push({ L, dist, x: clamp((v.x * 0.5 + 0.5) * w, 20, w - 20), y: clamp((-v.y * 0.5 + 0.5) * h, 20, h - 20) });
              break;
            }
          }
        });
        // 离镜头近的、已选中的优先显示，互相重叠的标签先让一让
        items.sort((a, b) => (a.L.id === st.selected ? -1 : b.L.id === st.selected ? 1 : a.dist - b.dist));
        const placed = [];
        items.forEach((it) => {
          if (placed.some((p) => Math.abs(p.x - it.x) < 30 && Math.abs(p.y - it.y) < 30)) return;
          placed.push(it);
          it.L.shown = true;
          it.L.el.style.transform = `translate(-50%,-50%) translate(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px)`;
        });
        labels.forEach((L) => { L.el.style.display = L.shown ? '' : 'none'; });
      });
    }
    function updateLabelState() {
      labels.forEach((L) => L.el.classList.toggle('active', L.id === st.selected));
    }

    /* ---------- 每帧更新 ---------- */
    if (three) {
      const { plane, camera, controls, ground, clouds } = three;
      const ease = (a, b, k) => a + (b - a) * k;
      let last = performance.now();
      scope.raf((now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const k = 1 - Math.exp(-dt * 5);
        const demo = st.demo ? DEMOS[st.demo] : null;
        cur.flaps = ease(cur.flaps, st.flaps, k);
        cur.gear = ease(cur.gear, st.gear, k);
        cur.elev = ease(cur.elev, demo ? demo.elev : 0, k);
        cur.ail = ease(cur.ail, demo ? demo.ail : 0, k);
        cur.rud = ease(cur.rud, demo ? demo.rud : 0, k);
        cur.roll = ease(cur.roll, demo ? demo.ail * rad(20) : 0, k);
        cur.pitch = ease(cur.pitch, demo ? demo.pitch : 0, k);
        cur.lift = ease(cur.lift, demo ? 5.5 : 0, k);
        cur.explode = ease(cur.explode, st.explode, 1 - Math.exp(-dt * 7));

        plane.anim.flapPivots.forEach((pv) => { pv.userData.rotor.rotation.x = cur.flaps * rad(32); });
        plane.anim.aileronPivots.forEach(({ pivot, side }) => { pivot.userData.rotor.rotation.x = -side * cur.ail * rad(18); });
        plane.anim.elevatorPivots.forEach((pv) => { pv.userData.rotor.rotation.x = -cur.elev * rad(20); });
        if (plane.anim.rudderPivot) plane.anim.rudderPivot.userData.rotor.rotation.x = cur.rud * rad(24);
        plane.anim.gears.forEach((g) => {
          g.pivot.rotation[g.axis] = g.angle * (1 - cur.gear);
          g.pivot.visible = cur.gear > 0.03;
        });
        plane.root.rotation.x = cur.roll;
        plane.root.rotation.z = cur.pitch;
        plane.root.position.y = cur.lift;
        plane.root.traverse((o) => {
          if (o.userData.explode) o.position.copy(o.userData.base).addScaledVector(o.userData.explode, cur.explode);
        });
        plane.anim.fans.forEach((f, i) => { f.rotation.x += dt * (i ? 9 : 9); });
        const blink = (now / 1000) % 1.3;
        plane.anim.beacons.forEach((m) => { m.userData.baseIntensity = blink < 0.14 ? 4 : 0.25; });
        plane.anim.strobes.forEach((m) => { m.userData.baseIntensity = (blink > 0.5 && blink < 0.56) || (blink > 0.66 && blink < 0.72) ? 5 : 0.6; });
        if (!st.selected && st.hover) applyHighlight();

        ground.material.opacity = clamp(1 - cur.explode * 1.6 - cur.lift * 0.12);
        ground.visible = ground.material.opacity > 0.01;
        clouds.rotation.y += dt * 0.012;

        // 剖面模式：始终切掉靠近镜头的那一半
        if (st.mode === 'cut') three.clipPlane.normal.set(0, 0, camera.position.z >= 0 ? -1 : 1);

        if (three.tween) three.tween(now);
        controls.autoRotate = st.spin && !three.tween;
        controls.update();
        renderer.render(scene, camera);
      });
    }

    /* ---------- 事件 ---------- */
    function clearViewMark() {
      st.view = null;
      $$('#view-seg button', container).forEach((b) => b.classList.remove('on'));
    }

    scope.on(container, 'click', (e) => {
      const chip = e.target.closest('[data-part]');
      if (chip) { select(chip.dataset.part, { focus: e.target.closest('.part-chips') !== null }); return; }
      const view = e.target.closest('[data-view]');
      if (view) {
        const v = VIEWS[view.dataset.view];
        $$('#view-seg button', container).forEach((b) => b.classList.toggle('on', b === view));
        st.view = view.dataset.view;
        if (three) { const pose = viewPose(v, three.camera, three.free); tweenCamera(pose.pos, pose.target); }
        sfx.click();
        return;
      }
      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) { setMode(modeBtn.dataset.mode); sfx.click(); return; }
      const toggle = e.target.closest('[data-toggle]');
      if (toggle) {
        const key = toggle.dataset.toggle;
        if (key === 'labels') { st.labels = !st.labels; toggle.classList.toggle('on', st.labels); }
        if (key === 'flaps') {
          st.flaps = st.flaps ? 0 : 1;
          toggle.classList.toggle('on', !!st.flaps);
          toggle.querySelector('span').textContent = st.flaps ? '收起襟翼' : '放下襟翼';
        }
        if (key === 'gear') {
          st.gear = st.gear ? 0 : 1;
          toggle.classList.toggle('on', !!st.gear);
          toggle.querySelector('span').textContent = st.gear ? '起落架' : '收起落架';
        }
        sfx.click();
        return;
      }
      const demoBtn = e.target.closest('[data-demo]');
      if (demoBtn) { setDemo(demoBtn.dataset.demo); return; }
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'focus') focusPart(st.selected);
        if (a === 'next') {
          const i = PARTS.findIndex((p) => p.id === st.selected);
          select(PARTS[(i + 1) % PARTS.length].id, { focus: true });
        }
        if (a === 'tour') startTour();
        if (a === 'xray') { setMode('xray'); select('cabin', { focus: true }); }
        if (a === 'zoom-in' || a === 'zoom-out') { clearViewMark(); zoomBy(a === 'zoom-in' ? 0.78 : 1.28); }
        if (a === 'reset') {
          st.view = 'iso';
          if (three) { const pose = viewPose(VIEWS.iso, three.camera, three.free); tweenCamera(pose.pos, pose.target); }
          $$('#view-seg button', container).forEach((b) => b.classList.toggle('on', b.dataset.view === 'iso'));
        }
        if (a === 'spin') { st.spin = !st.spin; act.classList.toggle('on', st.spin); }
      }
    });

    function setDemo(key) {
      st.demo = st.demo === key ? null : key;
      $$('#demo-btns .chip', container).forEach((b) => b.classList.toggle('on', b.dataset.demo === st.demo));
      const box = $('#s3d-demo', container);
      box.hidden = !st.demo;
      if (st.demo) $('#demo-text', container).textContent = DEMOS[st.demo].text;
      sfx.whoosh();
    }

    function zoomBy(f) {
      if (!three) return;
      const dir = three.camera.position.clone().sub(three.controls.target);
      const d = clamp(dir.length() * f, three.controls.minDistance, three.controls.maxDistance);
      tweenCamera(three.controls.target.clone().add(dir.setLength(d)), three.controls.target);
    }

    function startTour() {
      let i = 0;
      const order = ['fuselage', 'wing', 'engine', 'vstab', 'hstab', 'gear', 'cabin', 'cargo'];
      const step = () => {
        if (i >= order.length) { tourTimer = null; return; }
        select(order[i], { focus: true });
        i++;
        tourTimer = scope.timeout(step, 4200);
      };
      let tourTimer = scope.timeout(step, 0);
      scope.add(() => { if (tourTimer) clearTimeout(tourTimer); });
    }

    const explodeInput = $('#explode', container);
    scope.on(explodeInput, 'input', () => {
      st.explode = +explodeInput.value / 100;
      explodeInput.style.setProperty('--fill', `${explodeInput.value}%`);
    });

    if (three) {
      const down = { x: 0, y: 0, t: 0 };
      scope.on(canvas, 'pointerdown', (e) => { down.x = e.clientX; down.y = e.clientY; down.t = performance.now(); clearViewMark(); if (three.tween) three.tween = null; });
      scope.on(canvas, 'wheel', () => { clearViewMark(); if (three.tween) three.tween = null; }, { passive: true });
      scope.on(canvas, 'pointerup', (e) => {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 500) return;
        const id = pick(e.clientX, e.clientY);
        select(id);
      });
      scope.on(canvas, 'pointermove', (e) => {
        if (e.buttons) return;
        const id = pick(e.clientX, e.clientY);
        if (id !== st.hover) {
          st.hover = id;
          canvas.style.cursor = id ? 'pointer' : 'grab';
          if (!st.selected) applyHighlight();
        }
      });
      scope.on(canvas, 'pointerleave', () => { if (st.hover) { st.hover = null; if (!st.selected) applyHighlight(); } });
      scope.on(labelLayer, 'click', (e) => {
        const L = e.target.closest('.s3d-label');
        if (L) select(L.dataset.part);
      });
    }

    renderCard();
    renderChips();
    setMode('solid');

    scope.add(() => {
      if (three) {
        three.controls.dispose();
        scene.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        });
        renderer.dispose();
        renderer = null;
        scene = null;
      }
    });
  },

  destroy() {
    if (scope) { scope.dispose(); scope = null; }
  },
};

/* ================= 场景搭建 ================= */
function setupScene(canvas, stage, onResize) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;

  scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 600);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 8;
  controls.maxDistance = 130;
  controls.maxPolarAngle = Math.PI * 0.93;
  controls.autoRotateSpeed = 1.1;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.8;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d0c2, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(26, 46, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 5; sc.far = 160;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xf4f0e6, 0.75);
  fill.position.set(-30, 12, -26);
  scene.add(fill);

  const plane = buildAirplane();
  scene.add(plane.root);
  plane.root.traverse((o) => {
    if (o.isMesh) {
      if (o.material.emissive && o.material.userData.baseEmissive === undefined) {
        o.material.userData.baseEmissive = o.material.emissive.clone();
        o.material.userData.baseIntensity = o.material.emissiveIntensity;
      }
    }
  });

  // 跑道地面
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(74, 72),
    new THREE.MeshStandardMaterial({ map: runwayTexture(), transparent: true, roughness: 0.95, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  ground.receiveShadow = true;
  scene.add(ground);

  // 云朵
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, emissive: 0xd6d0c2, emissiveIntensity: 0.35 });
  const puff = new THREE.IcosahedronGeometry(1, 2);
  const rnd = mulberry(7);
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const n = 4 + Math.floor(rnd() * 4);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(puff, cloudMat);
      const s = 4 + rnd() * 5.5;
      m.scale.set(s * 1.5, s * 0.8, s);
      m.position.set((j - n / 2) * 6 + rnd() * 2.5, rnd() * 2.4, rnd() * 5 - 2.5);
      g.add(m);
    }
    const ang = (i / 18) * Math.PI * 2 + rnd() * 0.3;
    const dist = 150 + rnd() * 110;
    g.position.set(Math.cos(ang) * dist, -20 + rnd() * 80, Math.sin(ang) * dist);
    g.rotation.y = -ang + Math.PI / 2;
    clouds.add(g);
  }
  scene.add(clouds);

  const pickables = [];
  plane.root.traverse((o) => { if (o.isMesh) pickables.push(o); });
  const shellMats = new Set();
  pickables.forEach((m) => { if (m.userData.shell) { m.material.side = THREE.DoubleSide; shellMats.add(m.material); } });

  const three = {
    plane, camera, controls, ground, clouds, pickables, shellMats,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    clipPlane: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
    tween: null,
    free: { w: 1, h: 1, fullH: 1 },
  };

  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 竖屏时把视角放宽一点，保证整架飞机都在画面里
    camera.fov = w / h < 0.9 ? 52 : 35;
    // 上下两条工具栏盖住了画布的一部分：把画面中心挪到没被盖住的区域中间
    const sr = stage.getBoundingClientRect();
    const topEl = stage.querySelector('.s3d-top');
    const botEl = stage.querySelector('.s3d-bottom');
    const padTop = topEl ? Math.max(0, topEl.getBoundingClientRect().bottom - sr.top) : 0;
    const padBottom = botEl ? Math.max(0, sr.bottom - botEl.getBoundingClientRect().top) : 0;
    three.free = { w, h: Math.max(120, h - padTop - padBottom), fullH: h };
    camera.setViewOffset(w, h, 0, (padBottom - padTop) / 2, w, h);
    if (onResize) onResize();
  };
  resize();
  const start = viewPose(VIEWS.iso, camera, three.free);
  camera.position.copy(start.pos);
  controls.target.copy(start.target);
  controls.update();
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  scope.add(() => ro.disconnect());

  return three;
}

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function runwayTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2;
  // 云桥适配：技术台底改纯色，不用渐变
  
  
  
  
  g.fillStyle = 'rgba(230,225,212,0.95)';
  g.fillRect(0, 0, S, S);
  // 跑道中线与边线
  g.strokeStyle = 'rgba(251,248,240,0.9)';
  g.lineWidth = 5;
  g.setLineDash([26, 22]);
  g.beginPath(); g.moveTo(S * 0.12, cx); g.lineTo(S * 0.88, cx); g.stroke();
  g.setLineDash([]);
  g.lineWidth = 3;
  [cx - 120, cx + 120].forEach((y) => { g.beginPath(); g.moveTo(S * 0.14, y); g.lineTo(S * 0.86, y); g.stroke(); });
  g.strokeStyle = 'rgba(94,100,95,0.7)';
  g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cx, S * 0.3, 0, Math.PI * 2); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
