#!/usr/bin/env node
/**
 * 生成广东省 21 个地级市的真实行政边界 GeoJSON（大湾区地图用）。
 *
 * 数据来源：阿里云 DataV.GeoAtlas 行政区划边界（440000_full，数据来源于高德开放平台，公开可用）
 *   https://geo.datav.aliyun.com/areas_v3/bound/440000_full.json
 * 坐标：DataV 为 GCJ-02，这里转换为 WGS84（与香港、澳门边界一致）。
 * 后处理：Douglas-Peucker 保拓扑简化 + 5 位小数；前 9 个城市标记 gba: true（粤港澳大湾区内地九市）。
 *
 * 用法：node scripts/build-gd-geo.mjs            （在线拉取；可设 GD_GEO_SRC=<本地 json> 离线重建）
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISTRICTS } from '../packages/shared/dist/index.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps', 'web', 'src', 'assets', 'geo', 'gd-cities.json');
const RAW_CACHE = join(ROOT, '.local', 'geodata', '440000_full.json');
const SOURCE_URL = 'https://geo.datav.aliyun.com/areas_v3/bound/440000_full.json';
const TOLERANCE = Number(process.env.GD_GEO_TOLERANCE ?? 0.0016); // 约 160 米

const AREA_MAP = {
  440100: { code: 'GD-GZ', expect: '广州市' },
  440200: { code: 'GD-SG', expect: '韶关市' },
  440300: { code: 'GD-SZ', expect: '深圳市' },
  440400: { code: 'GD-ZH', expect: '珠海市' },
  440500: { code: 'GD-ST', expect: '汕头市' },
  440600: { code: 'GD-FS', expect: '佛山市' },
  440700: { code: 'GD-JM', expect: '江门市' },
  440800: { code: 'GD-ZJ', expect: '湛江市' },
  440900: { code: 'GD-MM', expect: '茂名市' },
  441200: { code: 'GD-ZQ', expect: '肇庆市' },
  441300: { code: 'GD-HZ', expect: '惠州市' },
  441400: { code: 'GD-MZ', expect: '梅州市' },
  441500: { code: 'GD-SW', expect: '汕尾市' },
  441600: { code: 'GD-HY', expect: '河源市' },
  441700: { code: 'GD-YJ', expect: '阳江市' },
  441800: { code: 'GD-QY', expect: '清远市' },
  441900: { code: 'GD-DG', expect: '东莞市' },
  442000: { code: 'GD-ZS', expect: '中山市' },
  445100: { code: 'GD-CZ', expect: '潮州市' },
  445200: { code: 'GD-JY', expect: '揭阳市' },
  445300: { code: 'GD-YF', expect: '云浮市' },
};

/* ------------------------------ GCJ-02 → WGS84 ------------------------------ */
const A = 6378245.0;
const EE = 0.006693421622965943;
const PI = Math.PI;

function transformLat(x, y) {
  let r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  r += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3;
  r += ((20 * Math.sin(y * PI) + 40 * Math.sin((y / 3) * PI)) * 2) / 3;
  r += ((160 * Math.sin((y / 12) * PI) + 320 * Math.sin((y * PI) / 30)) * 2) / 3;
  return r;
}

function transformLng(x, y) {
  let r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  r += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3;
  r += ((20 * Math.sin(x * PI) + 40 * Math.sin((x / 3) * PI)) * 2) / 3;
  r += ((150 * Math.sin((x / 12) * PI) + 300 * Math.sin((x / 30) * PI)) * 2) / 3;
  return r;
}

function wgs84ToGcj02(lng, lat) {
  let dLat = transformLat(lng - 105, lat - 35);
  let dLng = transformLng(lng - 105, lat - 35);
  const radLat = (lat / 180) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
}

function gcj02ToWgs84(lng, lat) {
  let wLng = lng;
  let wLat = lat;
  for (let i = 0; i < 6; i += 1) {
    const [gLng, gLat] = wgs84ToGcj02(wLng, wLat);
    wLng -= gLng - lng;
    wLat -= gLat - lat;
  }
  return [wLng, wLat];
}

/* ------------------------------ 简化与清理 ------------------------------ */
function round5(n) {
  return Math.round(n * 1e5) / 1e5;
}

function simplifyRing(ring, tol) {
  if (ring.length <= 8) return ring;
  const closed = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
  const points = closed ? ring.slice(0, -1) : ring.slice();
  if (points.length <= 5) return ring;
  const sqTol = tol * tol;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop();
    let maxDist = 0;
    let index = -1;
    const [x1, y1] = points[start];
    const [x2, y2] = points[end];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    for (let i = start + 1; i < end; i += 1) {
      const [px, py] = points[i];
      let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const dist = (px - cx) ** 2 + (py - cy) ** 2;
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (maxDist > sqTol && index > -1) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }
  const out = [];
  for (let i = 0; i < points.length; i += 1) if (keep[i]) out.push(points[i]);
  if (out.length < 3) return ring;
  out.push(out[0]);
  return out;
}

function convertRing(ring, tol) {
  const converted = ring.map((pt) => {
    const [lng, lat] = gcj02ToWgs84(pt[0], pt[1]);
    return [round5(lng), round5(lat)];
  });
  const dedup = [];
  for (const p of converted) {
    const last = dedup[dedup.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) dedup.push(p);
  }
  if (dedup.length > 1) {
    const first = dedup[0];
    const last = dedup[dedup.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) dedup.push([first[0], first[1]]);
  }
  return simplifyRing(dedup, tol);
}

function convertGeometry(geometry, tol) {
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates.map((r) => convertRing(r, tol)).filter((r) => r.length >= 4);
    return rings.length ? { type: 'Polygon', coordinates: rings } : null;
  }
  if (geometry.type === 'MultiPolygon') {
    const polys = geometry.coordinates
      .map((poly) => poly.map((r) => convertRing(r, tol)).filter((r) => r.length >= 4))
      .filter((poly) => poly.length > 0);
    if (!polys.length) return null;
    return { type: 'MultiPolygon', coordinates: polys };
  }
  return null;
}

function collectPoints(geometry) {
  const pts = [];
  const walk = (c) => {
    if (typeof c[0] === 'number') pts.push(c);
    else for (const x of c) walk(x);
  };
  walk(geometry.coordinates);
  return pts;
}

async function loadRaw() {
  const local = process.env.GD_GEO_SRC;
  if (local) {
    console.log(`读取本地源文件：${local}`);
    return JSON.parse(readFileSync(local, 'utf8'));
  }
  try {
    console.log(`拉取 ${SOURCE_URL}`);
    const res = await fetch(SOURCE_URL, {
      headers: { 'User-Agent': 'yunqiao-geo-build/1.0' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    mkdirSync(dirname(RAW_CACHE), { recursive: true });
    writeFileSync(RAW_CACHE, text, 'utf8');
    return JSON.parse(text);
  } catch (error) {
    if (existsSync(RAW_CACHE)) {
      console.warn(`在线拉取失败（${error.message}），使用本地缓存：${RAW_CACHE}`);
      return JSON.parse(readFileSync(RAW_CACHE, 'utf8'));
    }
    throw error;
  }
}

const raw = await loadRaw();
if (!Array.isArray(raw.features)) throw new Error('源文件不是 FeatureCollection');

const districtByCode = Object.fromEntries(DISTRICTS.map((d) => [d.code, d]));
const features = [];

for (const f of raw.features) {
  const adcode = Number(f.properties.adcode);
  const mapping = AREA_MAP[adcode];
  if (!mapping) {
    console.warn(`跳过未知 adcode：${adcode} ${f.properties.name}`);
    continue;
  }
  if (f.properties.name !== mapping.expect) {
    throw new Error(`名称不匹配：adcode ${adcode} 期望「${mapping.expect}」，实际「${f.properties.name}」`);
  }
  const meta = districtByCode[mapping.code];
  if (!meta) throw new Error(`DISTRICTS 缺少 ${mapping.code}`);
  const geometry = convertGeometry(f.geometry, TOLERANCE);
  if (!geometry) throw new Error(`分区 ${mapping.code} 几何为空`);
  features.push({
    type: 'Feature',
    properties: {
      code: meta.code,
      name: meta.code,
      nameZhCn: meta.nameZhCn,
      nameZhTw: meta.nameZhTw,
      nameEn: meta.nameEn,
      adcode,
      gba: Boolean(meta.gba),
    },
    geometry,
  });
}

const expectedCodes = DISTRICTS.filter((d) => d.region === 'GD' && d.onMap).map((d) => d.code).sort();
const gotCodes = features.map((f) => f.properties.code).sort();
if (JSON.stringify(expectedCodes) !== JSON.stringify(gotCodes)) {
  throw new Error(`分区集合不一致：期望 ${expectedCodes.join(',')}，实际 ${gotCodes.join(',')}`);
}
let minLng = Infinity;
let minLat = Infinity;
let maxLng = -Infinity;
let maxLat = -Infinity;
let totalPoints = 0;
for (const f of features) {
  const pts = collectPoints(f.geometry);
  totalPoints += pts.length;
  for (const p of pts) {
    minLng = Math.min(minLng, p[0]);
    maxLng = Math.max(maxLng, p[0]);
    minLat = Math.min(minLat, p[1]);
    maxLat = Math.max(maxLat, p[1]);
  }
}
if (minLng < 109.5 || maxLng > 117.5 || minLat < 20.1 || maxLat > 25.7) {
  throw new Error(`外接矩形异常：${minLng},${minLat} - ${maxLng},${maxLat}`);
}

const out = {
  type: 'FeatureCollection',
  features,
  meta: {
    source: '阿里云 DataV.GeoAtlas 行政区划边界（440000_full，数据来源于高德开放平台）',
    sourceUrl: SOURCE_URL,
    license: '公开数据，署名「阿里云 DataV·GeoAtlas / 高德开放平台」；仅用于科普展示与分区着色',
    coordinateSystem: 'WGS84（由 GCJ-02 迭代反解转换）',
    fetchedAt: new Date().toISOString().slice(0, 10),
  },
};
const json = JSON.stringify(out);
writeFileSync(OUT, json, 'utf8');
console.log(
  `已生成 ${OUT}（${(json.length / 1024).toFixed(1)} KB）：${features.length} 个地级市，${totalPoints} 个顶点，` +
    `范围 [${minLng.toFixed(2)}, ${minLat.toFixed(2)}] - [${maxLng.toFixed(2)}, ${maxLat.toFixed(2)}]`,
);
console.log('大湾区内地九市：' + features.filter((f) => f.properties.gba).map((f) => f.properties.nameZhCn).join('、'));
