/* eslint-disable */
// 来自参考站「航空科普互动站」的复用模块（vendored），保持原实现，仅做云桥适配修改。
// 用代码“搭”出来的一架窄体客机（参考 A320 / C919 的外形比例）
// 坐标约定：机头朝 +X，上方 +Y，右翼 +Z
import * as THREE from 'three';
import { lerp, rad } from '../utils.js';

const R = 2.0; // 机身半径（米）
export const GROUND_Y = -3.75;

/* ================= 机身外形函数 ================= */
function fusR(x) {
  if (x > 12) {
    const t = Math.min(1, (x - 12) / 7);
    return Math.max(0.03, R * Math.pow(1 - Math.pow(t, 2.2), 0.6));
  }
  if (x >= -7) return R;
  const t = (-7 - x) / 12;
  return R * (1 - 0.86 * Math.pow(t, 1.45));
}
function fusY(x) {
  if (x > 12) { const t = (x - 12) / 7; return -0.35 * t * t; }
  if (x >= -7) return 0;
  const t = (-7 - x) / 12;
  return 1.15 * Math.pow(t, 1.7);
}
function circleRing(x, r, cy, cz = 0, M = 48, a0 = 0, a1 = Math.PI * 2, closed = true) {
  const pts = [];
  const n = closed ? M : M + 1;
  for (let j = 0; j < n; j++) {
    const a = a0 + ((a1 - a0) * j) / M;
    pts.push([x, cy + r * Math.sin(a), cz + r * Math.cos(a)]);
  }
  return pts;
}

/* ================= 通用放样 ================= */
function loft(rings, { closed = true, capStart = false, capEnd = false, inward = false } = {}) {
  const N = rings.length;
  const M = rings[0].length;
  const W = closed ? M + 1 : M;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < W; j++) {
      const p = rings[i][j % M];
      pos.push(p[0], p[1], p[2]);
      uv.push(closed ? j / M : j / (M - 1), i / (N - 1));
    }
  }
  const sideIdx = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < W - 1; j++) {
      const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
      sideIdx.push([a, c, b], [b, c, d]);
    }
  }
  const centroid = (ring) => {
    const c = [0, 0, 0];
    ring.forEach((p) => { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; });
    return c.map((v) => v / ring.length);
  };
  const triNormal = (ia, ib, ic) => {
    const A = new THREE.Vector3(pos[ia * 3], pos[ia * 3 + 1], pos[ia * 3 + 2]);
    const B = new THREE.Vector3(pos[ib * 3], pos[ib * 3 + 1], pos[ib * 3 + 2]);
    const C = new THREE.Vector3(pos[ic * 3], pos[ic * 3 + 1], pos[ic * 3 + 2]);
    return B.sub(A).cross(C.sub(A));
  };
  // 自动判断绕向，保证法线朝外
  {
    const c0 = new THREE.Vector3(...centroid(rings[0]));
    const c1 = new THREE.Vector3(...centroid(rings[1]));
    const mid = c0.clone().add(c1).multiplyScalar(0.5);
    const t = sideIdx[Math.floor(sideIdx.length / 2)];
    const A = new THREE.Vector3(pos[t[0] * 3], pos[t[0] * 3 + 1], pos[t[0] * 3 + 2]);
    const n = triNormal(t[0], t[1], t[2]);
    const out = A.sub(mid);
    const want = inward ? -1 : 1;
    if (n.dot(out) * want < 0) sideIdx.forEach((t2) => { const x = t2[1]; t2[1] = t2[2]; t2[2] = x; });
  }
  sideIdx.forEach((t) => idx.push(t[0], t[1], t[2]));

  const addCap = (ring, outward) => {
    const base = pos.length / 3;
    const c = centroid(ring);
    ring.forEach((p) => { pos.push(p[0], p[1], p[2]); uv.push(0.5, 0.5); });
    pos.push(c[0], c[1], c[2]);
    uv.push(0.5, 0.5);
    const ci = base + M;
    const tris = [];
    for (let j = 0; j < M; j++) tris.push([ci, base + j, base + ((j + 1) % M)]);
    const n = triNormal(tris[0][0], tris[0][1], tris[0][2]);
    if (n.dot(outward) < 0) tris.forEach((t) => { const x = t[1]; t[1] = t[2]; t[2] = x; });
    tris.forEach((t) => idx.push(t[0], t[1], t[2]));
  };
  const v = (a) => new THREE.Vector3(...a);
  if (capStart && closed) addCap(rings[0], v(centroid(rings[0])).sub(v(centroid(rings[1]))));
  if (capEnd && closed) addCap(rings[N - 1], v(centroid(rings[N - 1])).sub(v(centroid(rings[N - 2]))));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (closed) {
    // 接缝处法线取平均，避免出现一条缝
    const nrm = geo.attributes.normal;
    for (let i = 0; i < N; i++) {
      const a = i * W, b = i * W + M;
      const nx = nrm.getX(a) + nrm.getX(b), ny = nrm.getY(a) + nrm.getY(b), nz = nrm.getZ(a) + nrm.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm.setXYZ(a, nx / l, ny / l, nz / l);
      nrm.setXYZ(b, nx / l, ny / l, nz / l);
    }
  }
  return geo;
}

/* ================= 翼型 ================= */
// 返回翼型轮廓点：x 为弦向比例（0=前缘，1=后缘），y 为厚度方向比例
function airfoil(M, { t = 0.12, m = 0.02, p = 0.4, xa = 0, xb = 1 } = {}) {
  const half = M >> 1;
  const up = [];
  const lo = [];
  for (let i = 0; i <= half; i++) {
    const beta = (i / half) * Math.PI;
    const xc = 0.5 * (1 - Math.cos(beta));
    const yt = 5 * t * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc ** 2 + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
    const yc = m === 0 ? 0 : xc < p
      ? (m / (p * p)) * (2 * p * xc - xc * xc)
      : (m / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * xc - xc * xc);
    const x = xa + (xb - xa) * xc;
    up.push([x, yc + yt]);
    lo.push([x, yc - yt]);
  }
  return [...up.reverse(), ...lo.slice(1)];
}

/* ================= 机翼参数 ================= */
const WING = { zRoot: 1.2, zTip: 17.2, leRoot: 3.9, leTip: -3.3, cRoot: 7.2, cTip: 1.7, yRoot: -1.22, yTip: 0.59 };
const WING_CUT = 0.72; // 后缘舵面的分缝位置（弦长比例）
const STAB_CUT = 0.68;
const FIN_CUT = 0.7;
function wingSec(z) {
  const s = (z - WING.zRoot) / (WING.zTip - WING.zRoot);
  return { le: lerp(WING.leRoot, WING.leTip, s), c: lerp(WING.cRoot, WING.cTip, s), y: lerp(WING.yRoot, WING.yTip, s), t: lerp(0.145, 0.105, s) };
}
function wingRing(z, side, xa = 0, xb = 1, M = 28) {
  const s = wingSec(z);
  return airfoil(M, { t: s.t, m: 0.025, p: 0.45, xa, xb }).map(([cx, cy]) => [s.le - cx * s.c, s.y + cy * s.c, side * z]);
}
const STAB = { zRoot: 0.6, zTip: 6.3, leRoot: -12.6, leTip: -16.1, cRoot: 4.2, cTip: 1.5, yRoot: 0.95, yTip: 1.52 };
function stabSec(z) {
  const s = (z - STAB.zRoot) / (STAB.zTip - STAB.zRoot);
  return { le: lerp(STAB.leRoot, STAB.leTip, s), c: lerp(STAB.cRoot, STAB.cTip, s), y: lerp(STAB.yRoot, STAB.yTip, s), t: 0.1 };
}
function stabRing(z, side, xa = 0, xb = 1, M = 24) {
  const s = stabSec(z);
  return airfoil(M, { t: s.t, m: 0, xa, xb }).map(([cx, cy]) => [s.le - cx * s.c, s.y + cy * s.c, side * z]);
}
const FIN = { yRoot: 0.6, yTip: 8.0, leRoot: -9.6, leTip: -15.38, cRoot: 6.6, cTip: 2.4 };
function finSec(h) {
  const s = h / (FIN.yTip - FIN.yRoot);
  return { le: lerp(FIN.leRoot, FIN.leTip, s), c: lerp(FIN.cRoot, FIN.cTip, s), y: FIN.yRoot + h, t: 0.1 };
}
function finRing(h, xa = 0, xb = 1, M = 24) {
  const s = finSec(h);
  return airfoil(M, { t: s.t, m: 0, xa, xb }).map(([cx, cz]) => [s.le - cx * s.c, s.y, cz * s.c]);
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

/* 绕任意铰链轴转动：返回枢轴组（外层定轴向，内层绕局部 X 转，避免改写外层四元数） */
function hinge(obj, pA, pB) {
  const pivot = new THREE.Group();
  pivot.position.copy(pA);
  pivot.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), pB.clone().sub(pA).normalize());
  pivot.updateMatrix();
  obj.geometry.applyMatrix4(pivot.matrix.clone().invert());
  const rotor = new THREE.Group();
  rotor.add(obj);
  pivot.add(rotor);
  pivot.userData.rotor = rotor;
  return pivot;
}

/* ================= 涂装贴图 ================= */
function fuselageTexture() {
  const W = 1024, H = 2048;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf8f0';
  g.fillRect(0, 0, W, H);
  // 机腹（u=0.75 是正下方）
  g.fillStyle = '#123f3b';
  g.fillRect(W * 0.566, 0, W * (0.934 - 0.566), H);
  // 腰线
  g.fillStyle = '#b5462a';
  g.fillRect(W * 0.548, 0, W * 0.018, H);
  g.fillRect(W * 0.934, 0, W * 0.018, H);
  g.fillStyle = '#4e7d74';
  g.fillRect(W * 0.534, 0, W * 0.01, H);
  g.fillRect(W * 0.956, 0, W * 0.01, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ================= 总装 ================= */
export function buildAirplane() {
  const root = new THREE.Group();
  const parts = {};
  const anim = { fans: [], flapPivots: [], aileronPivots: [], elevatorPivots: [], rudderPivot: null, gears: [], beacons: [], strobes: [] };

  const newPart = (id) => {
    const g = new THREE.Group();
    g.name = id;
    g.userData.partId = id;
    root.add(g);
    parts[id] = { id, group: g, materials: new Set(), anchors: [] };
    return g;
  };
  const mat = (id, color, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.06, ...o });
    parts[id].materials.add(m);
    return m;
  };
  const mesh = (geo, material, shadow = true) => {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  };
  const sub = (parent, explode) => {
    const g = new THREE.Group();
    g.userData.explode = new THREE.Vector3(...explode);
    g.userData.base = g.position.clone();
    parent.add(g);
    return g;
  };
  const anchor = (id, parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    parts[id].anchors.push(o);
  };
  // 用世界坐标标定锚点：铰链组自带旋转，直接写局部坐标会偏
  const anchorWorld = (id, parent, x, y, z) => {
    parent.updateMatrixWorld(true);
    const o = new THREE.Object3D();
    parent.worldToLocal(o.position.set(x, y, z));
    parent.add(o);
    parts[id].anchors.push(o);
  };

  /* ---------- 机身 ---------- */
  {
    const g = newPart('fuselage');
    const stations = [];
    for (let i = 0; i <= 24; i++) stations.push(-19 + i * 0.5);
    for (let i = 1; i <= 19; i++) stations.push(-7 + i);
    for (let i = 1; i <= 16; i++) stations.push(12 + (5.2 * i) / 16);
    const geo = loft(stations.map((x) => circleRing(x, fusR(x), fusY(x))), { capStart: true });
    const body = mesh(geo, mat('fuselage', 0xffffff, { map: fuselageTexture(), roughness: 0.38, metalness: 0.1, side: THREE.DoubleSide }));
    body.userData.shell = true;
    g.add(body);
    // 翼身整流罩
    const fair = mesh(new THREE.SphereGeometry(1, 32, 20), mat('fuselage', 0x123f3b, { roughness: 0.4 }));
    fair.scale.set(5.2, 0.8, 2.15);
    fair.position.set(0.1, -1.55, 0);
    fair.userData.shell = true;
    g.add(fair);
    anchor('fuselage', g, 7.5, 2.1, 0);
  }

  /* ---------- 雷达罩 ---------- */
  {
    const g = newPart('radome');
    const xs = range(17.2, 19, 8);
    const geo = loft(xs.map((x) => circleRing(x, fusR(x) + 0.012, fusY(x))), { capEnd: true });
    const m = mesh(geo, mat('radome', 0xdfe6ee, { roughness: 0.35 }));
    m.userData.shell = true;
    g.userData.explode = new THREE.Vector3(6, 0, 0);
    g.userData.base = g.position.clone();
    g.add(m);
    anchor('radome', g, 18.9, 0.2, 0);
  }

  /* ---------- 驾驶舱（风挡 + 内部） ---------- */
  {
    const g = newPart('cockpit');
    g.userData.explode = new THREE.Vector3(3.2, 4.5, 0);
    g.userData.base = g.position.clone();
    const glass = mat('cockpit', 0x161a1b, { roughness: 0.12, metalness: 0.55 });
    const patch = (x0, x1, a0, a1) => {
      const xs = range(x0, x1, 6);
      return loft(xs.map((x) => circleRing(x, fusR(x) + 0.016, fusY(x), 0, 8, rad(a0), rad(a1), false)), { closed: false });
    };
    const panes = [
      [15.78, 16.88, 30, 87], [15.78, 16.88, 93, 150],
      [14.62, 15.62, 30, 74], [14.62, 15.62, 106, 150],
    ];
    panes.forEach((p) => g.add(mesh(patch(...p), glass, false)));
    // 内部：地板、座椅、仪表板、飞行员
    const inner = new THREE.Group();
    g.add(inner);
    const floorM = mat('cockpit', 0x8f9db0, { roughness: 0.8 });
    const fl = mesh(new THREE.BoxGeometry(3.0, 0.1, 2.6), floorM, false);
    fl.position.set(15.1, -0.55, 0);
    inner.add(fl);
    const seatM = mat('cockpit', 0x334155, { roughness: 0.7 });
    [-0.55, 0.55].forEach((z) => {
      const base = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), seatM, false);
      base.position.set(15.35, -0.1, z);
      const back = mesh(new THREE.BoxGeometry(0.12, 0.95, 0.5), seatM, false);
      back.position.set(15.08, 0.35, z);
      inner.add(base, back);
      // 飞行员小人
      const shirt = mat('cockpit', 0xf4f6fa, { roughness: 0.7 });
      const skin = mat('cockpit', 0xf2c9a0, { roughness: 0.7 });
      const body = mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 12), shirt, false);
      body.position.set(15.3, 0.42, z);
      const head = mesh(new THREE.SphereGeometry(0.17, 16, 12), skin, false);
      head.position.set(15.32, 0.98, z);
      const cap = mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.09, 16), mat('cockpit', 0x123f3b), false);
      cap.position.set(15.32, 1.1, z);
      inner.add(body, head, cap);
    });
    const panel = mesh(new THREE.BoxGeometry(0.45, 0.62, 2.2), mat('cockpit', 0x1f2937, { roughness: 0.6 }), false);
    panel.position.set(16.42, 0.05, 0);
    panel.rotation.z = rad(-14);
    inner.add(panel);
    const screenM = mat('cockpit', 0x4e7d74, { emissive: 0x123f3b, emissiveIntensity: 0.5, roughness: 0.3 });
    [-0.75, -0.38, 0, 0.38, 0.75].forEach((z) => {
      const s = mesh(new THREE.PlaneGeometry(0.28, 0.2), screenM, false);
      s.position.set(16.18, 0.16, z);
      s.rotation.set(0, rad(-90), 0);
      inner.add(s);
    });
    anchor('cockpit', g, 16.3, 1.25, 0);
  }

  /* ---------- 舱门 ---------- */
  {
    const g = newPart('doors');
    const m = mat('doors', 0xdce5ef, { roughness: 0.4 });
    const patch = (x0, x1, a0, a1) => {
      const xs = range(x0, x1, 3);
      return loft(xs.map((x) => circleRing(x, fusR(x) + 0.012, fusY(x), 0, 8, rad(a0), rad(a1), false)), { closed: false });
    };
    const defs = [
      [12.0, 12.86, -17, 25], [-8.95, -8.05, -17, 25],
      [1.35, 2.0, -1, 25], [2.45, 3.1, -1, 25],
    ];
    defs.forEach((d) => {
      const r = sub(g, [0, 0, 5]);
      const l = sub(g, [0, 0, -5]);
      r.add(mesh(patch(d[0], d[1], d[2], d[3]), m, false));
      l.add(mesh(patch(d[0], d[1], 180 - d[3], 180 - d[2]), m, false));
    });
    anchor('doors', g, 12.4, 0.4, 2.05);
  }

  /* ---------- 客舱 ---------- */
  {
    const g = newPart('cabin');
    g.userData.explode = new THREE.Vector3(0, 6.5, 0);
    g.userData.base = g.position.clone();
    const floor = mesh(new THREE.BoxGeometry(23.4, 0.12, 3.56), mat('cabin', 0x9fb0c6, { roughness: 0.85 }), false);
    floor.position.set(2.05, -0.55, 0);
    g.add(floor);
    const rows = [];
    for (let i = 0; i < 23; i++) rows.push(12.3 - i * 0.86);
    const zs = [-1.45, -1.05, -0.65, 0.65, 1.05, 1.45];
    const baseG = new THREE.BoxGeometry(0.44, 0.12, 0.4);
    const backG = new THREE.BoxGeometry(0.1, 0.78, 0.4);
    const seatM = mat('cabin', 0xffffff, { roughness: 0.75 });
    const bases = new THREE.InstancedMesh(baseG, seatM, rows.length * zs.length);
    const backs = new THREE.InstancedMesh(backG, seatM, rows.length * zs.length);
    const d = new THREE.Object3D();
    const palette = [0x123f3b, 0x123f3b, 0x4e7d74, 0x2c5a54, 0xb5462a];
    let k = 0;
    rows.forEach((x, ri) => {
      zs.forEach((z, zi) => {
        d.position.set(x, -0.16, z);
        d.updateMatrix();
        bases.setMatrixAt(k, d.matrix);
        d.position.set(x - 0.2, 0.24, z);
        d.updateMatrix();
        backs.setMatrixAt(k, d.matrix);
        const col = new THREE.Color(ri % 7 === 3 && zi % 2 === 0 ? palette[4] : palette[(ri + zi) % 4]);
        bases.setColorAt(k, col);
        backs.setColorAt(k, col);
        k++;
      });
    });
    bases.instanceColor.needsUpdate = true;
    backs.instanceColor.needsUpdate = true;
    g.add(bases, backs);
    const wallM = mat('cabin', 0xcbd5e1, { roughness: 0.8 });
    const front = mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.06, 40), wallM, false);
    front.rotation.z = Math.PI / 2;
    front.position.set(13.7, 0, 0);
    const rear = mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.06, 40), wallM, false);
    rear.rotation.z = Math.PI / 2;
    rear.position.set(-9.4, 0, 0);
    g.add(front, rear);
    anchor('cabin', g, 4, 1.0, 0);
  }

  /* ---------- 货舱 ---------- */
  {
    const g = newPart('cargo');
    g.userData.explode = new THREE.Vector3(0, -6, 0);
    g.userData.base = g.position.clone();
    // 中央翼盒占了机身中段下部，集装箱只能放在机翼前后的两个货舱里
    const boxG = new THREE.BoxGeometry(1.15, 0.92, 1.2);
    const boxM = mat('cargo', 0xffffff, { roughness: 0.55, metalness: 0.35 });
    const spots = [];
    [6.2, 7.5, 8.8, 10.1].forEach((x) => [-0.7, 0.7].forEach((z) => spots.push([x, z])));
    [-5.9, -7.2, -8.5].forEach((x) => [-0.7, 0.7].forEach((z) => spots.push([x, z])));
    const inst = new THREE.InstancedMesh(boxG, boxM, spots.length);
    const d = new THREE.Object3D();
    spots.forEach(([x, z], k) => {
      d.position.set(x, -1.38, z);
      d.updateMatrix();
      inst.setMatrixAt(k, d.matrix);
      inst.setColorAt(k, new THREE.Color(k % 5 === 1 ? 0xb5462a : 0xb9c4d2));
    });
    inst.instanceColor.needsUpdate = true;
    g.add(inst);
    // 货舱地板
    const floorM = mat('cargo', 0x55606e, { roughness: 0.85 });
    [[5.6, 10.9], [-9.2, -5.2]].forEach(([a, b]) => {
      const f = mesh(new THREE.BoxGeometry(b - a, 0.06, 2.5), floorM, false);
      f.position.set((a + b) / 2, -1.86, 0);
      g.add(f);
    });
    anchor('cargo', g, 8.2, -1.25, 0);
  }

  /* ---------- 机翼 ---------- */
  {
    const g = newPart('wing');
    const wingM = () => mat('wing', 0xe3e8ef, { roughness: 0.48, metalness: 0.18 });
    // 襟翼/副翼从 72% 弦长处与主翼分开，主翼后缘留出开口，舵面才会严丝合缝
    const CUT = WING_CUT;
    [1, -1].forEach((side) => {
      const sg = sub(g, [0, 0, side * 7]);
      const zs = [1.2, 2.6, 5.8, 9, 12, 15, 17.2];
      // 主翼只到 72% 弦长
      sg.add(mesh(loft(zs.map((z) => wingRing(z, side, 0, CUT)), { capEnd: true }), wingM()));
      // 固定后缘：翼根、襟翼与副翼之间、翼尖
      [[1.2, 2.3], [8.6, 11.2], [16.4, 17.2]].forEach(([a, b]) => {
        sg.add(mesh(loft([a, (a + b) / 2, b].map((z) => wingRing(z, side, CUT + 0.002, 1)), { capStart: true, capEnd: true }), wingM()));
      });
      // 襟翼滑轨整流罩
      [3.6, 5.9, 8.1].forEach((z) => {
        const s = wingSec(z);
        const canoe = mesh(new THREE.SphereGeometry(1, 16, 10), wingM());
        canoe.scale.set(s.c * 0.2, 0.17, 0.2);
        canoe.position.set(s.le - s.c * 0.82, s.y - s.c * 0.06, side * z);
        sg.add(canoe);
      });
      if (side === 1) anchor('wing', sg, -1.5, 0.2, 10);
    });
  }

  /* ---------- 翼尖小翼 ---------- */
  {
    const g = newPart('winglet');
    const m = mat('winglet', 0x123f3b, { roughness: 0.4 });
    [1, -1].forEach((side) => {
      const sg = sub(g, [0, 3, side * 12]);
      const rings = [];
      let z = WING.zTip, y = WING.yTip;
      const steps = 7, L = 2.9;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const th = rad(82) * Math.pow(u, 0.8);
        if (i > 0) { z += (Math.cos(th) * L) / steps; y += (Math.sin(th) * L) / steps; }
        const c = lerp(WING.cTip, 0.75, u);
        const le = WING.leTip - 2.0 * u;
        const t = lerp(0.105, 0.08, u);
        const ny = Math.cos(th), nz = -side * Math.sin(th);
        rings.push(airfoil(24, { t, m: 0.02, p: 0.45 }).map(([cx, cy]) => [le - cx * c, y + ny * cy * c, side * z + nz * cy * c]));
      }
      sg.add(mesh(loft(rings, { capEnd: true }), m));
      if (side === 1) anchor('winglet', sg, -5.2, 3.1, 17.9);
    });
  }

  /* ---------- 襟翼 ---------- */
  {
    const g = newPart('flaps');
    [1, -1].forEach((side) => {
      const sg = sub(g, [-1.5, -3, side * 9]);
      const zs = [2.36, 4, 6, 8.54];
      const geo = loft(zs.map((z) => wingRing(z, side, WING_CUT + 0.002, 1)), { capStart: true, capEnd: true });
      const m = mesh(geo, mat('flaps', 0xcfd8e3, { roughness: 0.5, metalness: 0.18 }));
      const hA = wingSec(2.36), hB = wingSec(8.54);
      const pA = new THREE.Vector3(hA.le - WING_CUT * hA.c, hA.y, side * 2.36);
      const pB = new THREE.Vector3(hB.le - WING_CUT * hB.c, hB.y, side * 8.54);
      const pv = hinge(m, side === 1 ? pA : pB, side === 1 ? pB : pA);
      pv.userData.base = pv.position.clone();
      sg.add(pv);
      anim.flapPivots.push(pv);
      if (side === 1) {
        const s = wingSec(5.5);
        anchorWorld('flaps', pv, s.le - 0.86 * s.c, s.y - 0.05, 5.5);
      }
    });
  }

  /* ---------- 副翼 ---------- */
  {
    const g = newPart('ailerons');
    [1, -1].forEach((side) => {
      const sg = sub(g, [-2.5, -1.5, side * 11]);
      const zs = [11.26, 13.5, 16.34];
      const geo = loft(zs.map((z) => wingRing(z, side, WING_CUT + 0.002, 1)), { capStart: true, capEnd: true });
      const m = mesh(geo, mat('ailerons', 0xc4cedb, { roughness: 0.5, metalness: 0.18 }));
      const hA = wingSec(11.26), hB = wingSec(16.34);
      const pA = new THREE.Vector3(hA.le - WING_CUT * hA.c, hA.y, side * 11.26);
      const pB = new THREE.Vector3(hB.le - WING_CUT * hB.c, hB.y, side * 16.34);
      const pv = hinge(m, side === 1 ? pA : pB, side === 1 ? pB : pA);
      pv.userData.base = pv.position.clone();
      sg.add(pv);
      anim.aileronPivots.push({ pivot: pv, side });
      if (side === 1) {
        const s = wingSec(13.8);
        anchorWorld('ailerons', pv, s.le - 0.86 * s.c, s.y - 0.03, 13.8);
      }
    });
  }

  /* ---------- 发动机 ---------- */
  const ENG = { z: 5.8, y: -2.3 };
  const nacelleOuter = [[0.25, 0.74], [0.9, 0.92], [2.0, 1.08], [3.2, 1.13], [4.1, 1.07], [4.45, 0.99]];
  const nacelleLip = [[4.45, 0.99], [4.58, 0.945], [4.65, 0.89], [4.6, 0.835], [4.42, 0.82]];
  const gEngine = newPart('engine');
  [1, -1].forEach((side) => {
    const sg = sub(gEngine, [0, -5, side * 7]);
    const white = mat('engine', 0xf4f6f9, { roughness: 0.35, metalness: 0.12 });
    const blue = mat('engine', 0x123f3b, { roughness: 0.3, metalness: 0.15 });
    const dark = mat('engine', 0x1e2530, { roughness: 0.7, side: THREE.DoubleSide });
    const metal = mat('engine', 0x7a8794, { roughness: 0.35, metalness: 0.8 });
    const cz = side * ENG.z, cy = ENG.y;
    sg.add(mesh(loft(nacelleOuter.map(([x, r]) => circleRing(x, r, cy, cz, 36))), white));
    sg.add(mesh(loft(nacelleLip.map(([x, r]) => circleRing(x, r, cy, cz, 36))), blue));
    sg.add(mesh(loft([[4.42, 0.82], [3.4, 0.84]].map(([x, r]) => circleRing(x, r, cy, cz, 36)), { inward: true }), dark, false));
    const disc = mesh(new THREE.CircleGeometry(0.86, 36), dark, false);
    disc.rotation.y = Math.PI / 2;
    disc.position.set(3.36, cy, cz);
    sg.add(disc);
    // 风扇
    const fan = new THREE.Group();
    fan.position.set(3.46, cy, cz);
    const bladeG = new THREE.BoxGeometry(0.3, 0.62, 0.03);
    const bladeM = mat('engine', 0x5d6875, { roughness: 0.35, metalness: 0.75 });
    for (let i = 0; i < 16; i++) {
      const holder = new THREE.Group();
      holder.rotation.x = (i / 16) * Math.PI * 2;
      const b = mesh(bladeG, bladeM, false);
      b.position.y = 0.5;
      b.rotation.y = 0.6;
      holder.add(b);
      fan.add(holder);
    }
    const spinner = mesh(new THREE.ConeGeometry(0.27, 0.66, 24), mat('engine', 0xe9edf2, { roughness: 0.3, metalness: 0.3 }), false);
    spinner.rotation.z = -Math.PI / 2;
    spinner.position.x = 0.22;
    fan.add(spinner);
    sg.add(fan);
    anim.fans.push(fan);
    // 尾喷口
    sg.add(mesh(loft([[0.7, 0.52], [-0.4, 0.4], [-1.0, 0.24]].map(([x, r]) => circleRing(x, r, cy, cz, 28)), { capEnd: true }), metal));
    const ringFace = mesh(new THREE.RingGeometry(0.5, 0.76, 36), dark, false);
    ringFace.rotation.y = -Math.PI / 2;
    ringFace.position.set(0.26, cy, cz);
    sg.add(ringFace);
    if (side === 1) anchor('engine', sg, 2.4, ENG.y, side * ENG.z + 1.15);
  });

  /* ---------- 挂架 ---------- */
  {
    const g = newPart('pylon');
    const m = mat('pylon', 0xd5dce5, { roughness: 0.5, metalness: 0.2 });
    const shape = new THREE.Shape();
    [[3.6, -1.02], [2.0, -0.86], [-1.0, -0.92], [-1.7, -1.05], [0.0, -1.15], [2.8, -1.12]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    [1, -1].forEach((side) => {
      const sg = sub(g, [0, -2.6, side * 7]);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
      geo.translate(0, 0, side * ENG.z - 0.15);
      sg.add(mesh(geo, m));
      if (side === 1) anchor('pylon', sg, 1.4, -1.0, side * ENG.z);
    });
  }

  /* ---------- 垂直尾翼 + 方向舵 ---------- */
  {
    const g = newPart('vstab');
    const hs = range(0, 7.4, 6);
    g.add(mesh(loft(hs.map((h) => finRing(h, 0, FIN_CUT)), { capEnd: true }), mat('vstab', 0x123f3b, { roughness: 0.4 })));
    g.add(mesh(loft([0, 0.14, 0.28].map((h) => finRing(h, FIN_CUT + 0.002, 1)), { capStart: true, capEnd: true }), mat('vstab', 0x123f3b, { roughness: 0.4 })));
    g.userData.explode = new THREE.Vector3(0, 6.5, 0);
    g.userData.base = g.position.clone();
    // 尾翼上的徽标（两面）
    const badgeM = mat('vstab', 0xb5462a, { roughness: 0.4 });
    [1, -1].forEach((side) => {
      const star = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.42 : 1.0;
        const a = rad(-90 + i * 36);
        const x = Math.cos(a) * r, y = -Math.sin(a) * r;
        if (i) star.lineTo(x, y); else star.moveTo(x, y);
      }
      const geo = new THREE.ShapeGeometry(star);
      const b = mesh(geo, badgeM, false);
      b.scale.setScalar(0.8);
      b.position.set(-14.45, 4.6, side * 0.25);
      b.rotation.y = side === 1 ? 0 : Math.PI;
      g.add(b);
    });
    anchor('vstab', g, -12.6, 5.6, 0);
  }
  {
    const g = newPart('rudder');
    g.userData.explode = new THREE.Vector3(-5, 7.5, 0);
    g.userData.base = g.position.clone();
    const hs = range(0.3, 7.4, 5);
    const m = mesh(loft(hs.map((h) => finRing(h, FIN_CUT + 0.002, 1)), { capStart: true, capEnd: true }), mat('rudder', 0x123f3b, { roughness: 0.4 }));
    const a = finSec(0.3), b = finSec(7.4);
    const pA = new THREE.Vector3(a.le - FIN_CUT * a.c, a.y, 0);
    const pB = new THREE.Vector3(b.le - FIN_CUT * b.c, b.y, 0);
    const pv = hinge(m, pA, pB);
    pv.userData.base = pv.position.clone();
    g.add(pv);
    anim.rudderPivot = pv;
    const s = finSec(4);
    anchorWorld('rudder', pv, s.le - 0.85 * s.c, s.y, 0);
  }

  /* ---------- 水平尾翼 + 升降舵 ---------- */
  {
    const g = newPart('hstab');
    [1, -1].forEach((side) => {
      const sg = sub(g, [0, 0, side * 8]);
      const zs = [0.6, 2.5, 4.5, 6.3];
      sg.add(mesh(loft(zs.map((z) => stabRing(z, side, 0, STAB_CUT)), { capEnd: true }), mat('hstab', 0xe3e8ef, { roughness: 0.48, metalness: 0.18 })));
      [[0.6, 1.28], [6.12, 6.3]].forEach(([a, b]) => {
        sg.add(mesh(loft([a, (a + b) / 2, b].map((z) => stabRing(z, side, STAB_CUT + 0.002, 1)), { capStart: true, capEnd: true }), mat('hstab', 0xe3e8ef, { roughness: 0.48, metalness: 0.18 })));
      });
      if (side === 1) anchor('hstab', sg, -15, 1.4, 3.6);
    });
  }
  {
    const g = newPart('elevator');
    [1, -1].forEach((side) => {
      const sg = sub(g, [-4.5, 0, side * 9.5]);
      const zs = [1.3, 3.5, 6.1];
      const m = mesh(loft(zs.map((z) => stabRing(z, side, STAB_CUT + 0.002, 1)), { capStart: true, capEnd: true }), mat('elevator', 0xc4cedb, { roughness: 0.5, metalness: 0.18 }));
      const a = stabSec(1.3), b = stabSec(6.1);
      const pA = new THREE.Vector3(a.le - STAB_CUT * a.c, a.y, side * 1.3);
      const pB = new THREE.Vector3(b.le - STAB_CUT * b.c, b.y, side * 6.1);
      const pv = hinge(m, side === 1 ? pA : pB, side === 1 ? pB : pA);
      pv.userData.base = pv.position.clone();
      sg.add(pv);
      anim.elevatorPivots.push(pv);
      if (side === 1) {
        const s = stabSec(3.7);
        anchorWorld('elevator', pv, s.le - 0.84 * s.c, s.y, 3.7);
      }
    });
  }

  /* ---------- 起落架 ---------- */
  {
    const g = newPart('gear');
    g.userData.explode = new THREE.Vector3(0, -4.2, 0);
    g.userData.base = g.position.clone();
    const strutM = mat('gear', 0xc9d2dc, { roughness: 0.35, metalness: 0.7 });
    const tireM = mat('gear', 0x1c2026, { roughness: 0.9 });
    const hubM = mat('gear', 0xd9dee5, { roughness: 0.4, metalness: 0.6 });
    const wheel = (r, w) => {
      const grp = new THREE.Group();
      const t = mesh(new THREE.CylinderGeometry(r, r, w, 28), tireM);
      t.rotation.x = Math.PI / 2;
      const h = mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 20), hubM, false);
      h.rotation.x = Math.PI / 2;
      grp.add(t, h);
      return grp;
    };
    const strut = (len, r = 0.1) => {
      const s = mesh(new THREE.CylinderGeometry(r, r * 0.8, len, 16), strutM);
      s.position.y = -len / 2;
      const sleeve = mesh(new THREE.CylinderGeometry(r * 1.7, r * 1.7, len * 0.4, 16), strutM, false);
      sleeve.position.y = -len * 0.2;
      const g2 = new THREE.Group();
      g2.add(s, sleeve);
      return g2;
    };
    // 前起落架
    const nose = new THREE.Group();
    nose.position.set(14.3, -1.7, 0);
    nose.add(strut(1.6));
    const nw = wheel(0.42, 0.26);
    nw.position.y = -1.62;
    const nw2 = wheel(0.42, 0.26);
    nw2.position.set(0, -1.62, 0.36);
    const nw3 = wheel(0.42, 0.26);
    nw3.position.set(0, -1.62, -0.36);
    nose.add(nw, nw2, nw3);
    g.add(nose);
    anim.gears.push({ pivot: nose, axis: 'z', angle: rad(96) });
    // 主起落架
    [1, -1].forEach((side) => {
      const mg = new THREE.Group();
      mg.position.set(-0.9, -1.0, side * 3.9);
      mg.add(strut(2.2, 0.13));
      [-0.38, 0.38].forEach((dz) => {
        const w = wheel(0.55, 0.34);
        w.position.set(0, -2.2, dz);
        mg.add(w);
      });
      g.add(mg);
      anim.gears.push({ pivot: mg, axis: 'x', angle: side * rad(92) });
    });
    anchor('gear', g, 14.3, -3.0, 0);
  }

  /* ---------- 航行灯 ---------- */
  {
    const g = newPart('lights');
    const mk = (color, x, y, z, explode, kind = 'nav') => {
      const sg = sub(g, explode);
      const m = mat('lights', color, { emissive: color, emissiveIntensity: 1.2, roughness: 0.3 });
      const s = mesh(new THREE.SphereGeometry(0.13, 16, 12), m, false);
      s.position.set(x, y, z);
      sg.add(s);
      if (kind === 'beacon') anim.beacons.push(m);
      if (kind === 'strobe') anim.strobes.push(m);
      return sg;
    };
    mk(0xff2d2d, WING.leTip - 0.2, WING.yTip + 0.1, -17.35, [0, 0, -7]);
    mk(0x22e06b, WING.leTip - 0.2, WING.yTip + 0.1, 17.35, [0, 0, 7]);
    mk(0xffffff, -19.05, 1.15, 0, [0, 0, 0], 'strobe');
    mk(0xff2d2d, 2.5, 2.06, 0, [0, 0, 0], 'beacon');
    mk(0xff2d2d, 2.5, -2.36, 0, [0, 0, 0], 'beacon');
    anchor('lights', g, WING.leTip - 0.2, WING.yTip + 0.5, 17.35);
  }

  /* ---------- 舷窗 ---------- */
  {
    const glass = new THREE.MeshStandardMaterial({ color: 0x161a1b, roughness: 0.12, metalness: 0.5 });
    const sh = new THREE.Shape();
    const w = 0.115, h = 0.17, r = 0.09;
    sh.moveTo(-w + r, -h);
    sh.lineTo(w - r, -h);
    sh.quadraticCurveTo(w, -h, w, -h + r);
    sh.lineTo(w, h - r);
    sh.quadraticCurveTo(w, h, w - r, h);
    sh.lineTo(-w + r, h);
    sh.quadraticCurveTo(-w, h, -w, h - r);
    sh.lineTo(-w, -h + r);
    sh.quadraticCurveTo(-w, -h, -w + r, -h);
    const geo = new THREE.ShapeGeometry(sh, 6);
    const xs = [];
    for (let x = 11.3; x > -6.7; x -= 0.53) xs.push(x);
    const inst = new THREE.InstancedMesh(geo, glass, xs.length * 2);
    const a = rad(16);
    const m4 = new THREE.Matrix4();
    xs.forEach((x, i) => {
      [1, -1].forEach((side, si) => {
        const yAxis = new THREE.Vector3(0, Math.cos(a), -side * Math.sin(a));
        const zAxis = new THREE.Vector3(0, Math.sin(a), side * Math.cos(a));
        const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis);
        m4.makeBasis(xAxis, yAxis, zAxis);
        m4.setPosition(x, (R + 0.012) * Math.sin(a), side * (R + 0.012) * Math.cos(a));
        inst.setMatrixAt(i * 2 + si, m4);
      });
    });
    inst.userData.shell = true;
    parts.fuselage.group.add(inst);
    parts.fuselage.materials.add(glass);
  }

  return { root, parts, anim };
}
