#!/usr/bin/env node
/**
 * 把香港官方 18 区边界 GeoJSON 规范化为前端地图可直接注册的格式：
 *   properties: { code, nameZhCn, nameZhTw, name }，name 设为 code 以避免中英文名不一致导致着色失败。
 *   geometry: Polygon，坐标保留 5 位小数，并用 Douglas-Peucker 做保拓扑简化（每条环独立简化、保证首尾闭合）。
 *
 * 来源：香港特区政府 DATA.GOV.HK（民政事务总署），数据集 had_rcd_1634523272907_75218
 * 许可：DATA.GOV.HK 使用条款（可免费下载、分发、复制、二次加工；须标明来源并承认特区政府知识产权）
 * 取得日期：2026-12-17
 *
 * 用法：node scripts/prepare-geo.mjs <raw.geojson> <out.geojson> [tolerance]
 * 说明：澳门分区边界由 scripts/build-mo-geo.mjs 从公开数据生成（见 docs/地图数据来源与许可.md）。
 */
import { readFileSync, writeFileSync, statSync } from 'node:fs';

const [rawPath, outPath, toleranceArg] = process.argv.slice(2);
if (!rawPath || !outPath) {
  console.error('用法：node scripts/prepare-geo.mjs <raw.geojson> <out.geojson> [tolerance]');
  process.exit(1);
}

// 官方 AREA_CODE → 我们自己的分区代码（packages/shared 的 DISTRICTS）
const CODE_MAP = {
  CW: 'HK-CW',
  WC: 'HK-WC',
  EST: 'HK-EA',
  STH: 'HK-SO',
  YTM: 'HK-YTM',
  SSP: 'HK-SSP',
  KLC: 'HK-KC',
  WTS: 'HK-WTS',
  KT: 'HK-KT',
  KC: 'HK-KI',
  TW: 'HK-TW',
  TM: 'HK-TM',
  YL: 'HK-YL',
  NTH: 'HK-NO',
  TP: 'HK-TP',
  ST: 'HK-ST',
  SK: 'HK-SK',
  ILD: 'HK-IS',
};

// 官方只有繁体名，简体名为我们已知的对应写法（与 packages/shared 一致）
const ZH_CN = {
  'HK-CW': '中西区',
  'HK-WC': '湾仔区',
  'HK-EA': '东区',
  'HK-SO': '南区',
  'HK-YTM': '油尖旺区',
  'HK-SSP': '深水埗区',
  'HK-KC': '九龙城区',
  'HK-WTS': '黄大仙区',
  'HK-KT': '观塘区',
  'HK-KI': '葵青区',
  'HK-TW': '荃湾区',
  'HK-TM': '屯门区',
  'HK-YL': '元朗区',
  'HK-NO': '北区',
  'HK-TP': '大埔区',
  'HK-ST': '沙田区',
  'HK-SK': '西贡区',
  'HK-IS': '离岛区',
};

const tolerance = Number(toleranceArg ?? 0.0004); // 约 40 米，保拓扑且足够画 320px 高的地图

/** Douglas-Peucker 简化；坐标 [lng, lat]。 */
function simplifyRing(ring, tol) {
  if (ring.length <= 4) return ring;
  const closed = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
  const points = closed ? ring.slice(0, -1) : ring.slice();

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
  if (out.length < 3) return ring.slice(0, 4);
  // 闭合
  out.push(out[0]);
  return out;
}

const round = (coord) => [Number(coord[0].toFixed(5)), Number(coord[1].toFixed(5))];

const raw = JSON.parse(readFileSync(rawPath, 'utf8'));
if (raw.type !== 'FeatureCollection') throw new Error('输入不是 FeatureCollection');

const features = [];
let beforePts = 0;
let afterPts = 0;

for (const feature of raw.features) {
  const props = feature.properties ?? {};
  const code = CODE_MAP[props.AREA_CODE];
  if (!code) throw new Error(`未识别的 AREA_CODE：${props.AREA_CODE}`);
  if (!ZH_CN[code]) throw new Error(`缺少简体名：${code}`);

  const geometry = feature.geometry;
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : null;
  if (!polygons) throw new Error(`不支持的几何类型：${geometry.type}`);

  const rings = polygons.map((ringsOfPoly) =>
    ringsOfPoly.map((ring) => {
      beforePts += ring.length;
      const simplified = simplifyRing(ring, tolerance).map(round);
      afterPts += simplified.length;
      return simplified;
    }),
  );

  const outputGeometry =
    rings.length === 1
      ? { type: 'Polygon', coordinates: rings[0] }
      : { type: 'MultiPolygon', coordinates: rings };

  features.push({
    type: 'Feature',
    properties: {
      code,
      nameZhCn: ZH_CN[code],
      nameZhTw: props.NAME_TC,
      nameEn: props.NAME_EN ?? '',
      name: code,
    },
    geometry: outputGeometry,
  });
}

// 校验
const codes = new Set(features.map((f) => f.properties.code));
if (features.length !== 18) throw new Error(`应有 18 个分区，实际 ${features.length}`);
if (codes.size !== 18) throw new Error('存在重复或缺失的分区代码');
for (const f of features) {
  const coords = f.geometry.coordinates;
  const flat = f.geometry.type === 'Polygon' ? coords : coords.flat();
  for (const ring of flat) {
    if (ring.length < 4) throw new Error(`${f.properties.code} 存在空几何`);
    if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
      throw new Error(`${f.properties.code} 外环未闭合`);
    }
  }
}

const out = {
  type: 'FeatureCollection',
  features,
};
writeFileSync(outPath, JSON.stringify(out));
const size = statSync(outPath).size;
console.log(
  `已写出 ${outPath}：${features.length} 个分区，顶点 ${beforePts} → ${afterPts}，文件 ${(size / 1024).toFixed(0)}KB（tolerance=${tolerance}）`,
);
if (size > 300 * 1024) {
  console.warn('⚠️ 文件仍大于 300KB，可调大 tolerance 或进一步降低坐标精度');
}
