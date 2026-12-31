#!/usr/bin/env node
/**
 * 生成澳门 8 个分区（7 堂区 + 路氹填海区）的真实行政边界 GeoJSON。
 *
 * 数据来源：阿里云 DataV.GeoAtlas 行政区划边界（820000_full，数据来源于高德开放平台，公开可用）
 *   https://geo.datav.aliyun.com/areas_v3/bound/820000_full.json
 * 坐标：DataV 为 GCJ-02，这里转换为 WGS84（与应用内香港官方边界一致）。
 * 说明：仅用于科普展示与分区着色，不作为测绘依据。署名见页脚与 docs/地图数据来源与许可.md。
 *
 * 用法：node scripts/build-mo-geo.mjs            （在线拉取；可设 MO_GEO_SRC=<本地 json> 离线重建）
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISTRICTS } from '../packages/shared/dist/index.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps', 'web', 'src', 'assets', 'geo', 'mo-parishes.json');
const RAW_CACHE = join(ROOT, '.local', 'geodata', '820000_full.json');
const SOURCE_URL = 'https://geo.datav.aliyun.com/areas_v3/bound/820000_full.json';

/** DataV 澳门分区 adcode → 云桥分区代码（与 packages/shared 的 DISTRICTS 对齐）。 */
const AREA_MAP = {
  820001: { code: 'MO-FAT', expect: '花地玛堂区' },
  820002: { code: 'MO-SAN', expect: '花王堂区' },
  820003: { code: 'MO-LAZ', expect: '望德堂区' },
  820004: { code: 'MO-SE', expect: '大堂区' },
  820005: { code: 'MO-SAO', expect: '风顺堂区' },
  820006: { code: 'MO-CAR', expect: '嘉模堂区' },
  820007: { code: 'MO-COT', expect: '路凼填海区' },
  820008: { code: 'MO-SFR', expect: '圣方济各堂区' },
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

/** 迭代反解：求解使 wgs84ToGcj02(w) == gcj 的 w，精度远小于 1 米。 */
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

/* ------------------------------ 几何处理 ------------------------------ */
function round5(n) {
  return Math.round(n * 1e5) / 1e5;
}

function cleanRing(ring, convert) {
  const out = [];
  for (const pt of ring) {
    const [lng, lat] = convert(pt[0], pt[1]);
    const p = [round5(lng), round5(lat)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) out.push([first[0], first[1]]);
  }
  return out;
}

function convertGeometry(geometry, convert) {
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates.map((ring) => cleanRing(ring, convert)).filter((r) => r.length >= 4);
    return rings.length ? { type: 'Polygon', coordinates: rings } : null;
  }
  if (geometry.type === 'MultiPolygon') {
    const polys = geometry.coordinates
      .map((poly) => poly.map((ring) => cleanRing(ring, convert)).filter((r) => r.length >= 4))
      .filter((poly) => poly.length > 0);
    if (!polys.length) return null;
    return polys.length === 1
      ? { type: 'Polygon', coordinates: polys[0] }
      : { type: 'MultiPolygon', coordinates: polys };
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

/* ------------------------------ 主流程 ------------------------------ */
async function loadRaw() {
  const local = process.env.MO_GEO_SRC;
  if (local) {
    console.log(`读取本地源文件：${local}`);
    return JSON.parse(readFileSync(local, 'utf8'));
  }
  try {
    console.log(`拉取 ${SOURCE_URL}`);
    const res = await fetch(SOURCE_URL, { headers: { 'User-Agent': 'yunqiao-geo-build/1.0' }, signal: AbortSignal.timeout(30_000) });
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
  const geometry = convertGeometry(f.geometry, gcj02ToWgs84);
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
    },
    geometry,
  });
}

/* ------------------------------ 校验 ------------------------------ */
const expectedCodes = DISTRICTS.filter((d) => d.region === 'MO' && d.onMap).map((d) => d.code).sort();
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
  for (let i = 0; i < pts.length; i += 1) {
    minLng = Math.min(minLng, pts[i][0]);
    maxLng = Math.max(maxLng, pts[i][0]);
    minLat = Math.min(minLat, pts[i][1]);
    maxLat = Math.max(maxLat, pts[i][1]);
  }
}
if (minLng < 113.5 || maxLng > 113.62 || minLat < 22.09 || maxLat > 22.23) {
  throw new Error(`外接矩形异常：${minLng},${minLat} - ${maxLng},${maxLat}`);
}

const out = {
  type: 'FeatureCollection',
  features,
  meta: {
    source: '阿里云 DataV.GeoAtlas 行政区划边界（820000_full，数据来源于高德开放平台）',
    sourceUrl: SOURCE_URL,
    license: '公开数据，署名「阿里云 DataV·GeoAtlas / 高德开放平台」；仅用于科普展示与分区着色',
    coordinateSystem: 'WGS84（由 GCJ-02 迭代反解转换）',
    fetchedAt: new Date().toISOString().slice(0, 10),
  },
};
writeFileSync(OUT, JSON.stringify(out), 'utf8');
console.log(
  `已生成 ${OUT}：${features.length} 个分区，${totalPoints} 个顶点，` +
    `范围 [${minLng.toFixed(3)}, ${minLat.toFixed(3)}] - [${maxLng.toFixed(3)}, ${maxLat.toFixed(3)}]`,
);
for (const f of features) {
  console.log(`  ${f.properties.code} ${f.properties.nameZhCn} ${f.geometry.type}`);
}
