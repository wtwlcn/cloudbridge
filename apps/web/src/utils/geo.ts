export interface GeoFeature {
  type: 'Feature';
  properties: { code: string; name?: string; nameZhCn?: string; nameZhTw?: string };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface GeoCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
  meta?: Record<string, unknown>;
}

export interface MapShape {
  code: string;
  d: string;
  /** 分区重心（屏幕坐标），用于标注数字。 */
  cx: number;
  cy: number;
}

interface Projected {
  width: number;
  height: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  project: (lng: number, lat: number) => [number, number];
}

function projectCollection(geo: GeoCollection, width: number, height: number, padding: number): Projected {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const visit = (ring: number[][]) => {
    for (const pt of ring) {
      const lng = pt[0];
      const lat = pt[1];
      if (lng === undefined || lat === undefined) continue;
      if (lng < minX) minX = lng;
      if (lng > maxX) maxX = lng;
      if (lat < minY) minY = lat;
      if (lat > maxY) maxY = lat;
    }
  };

  for (const f of geo.features) {
    const g = f.geometry;
    if (g.type === 'Polygon') {
      for (const ring of g.coordinates as number[][][]) visit(ring);
    } else {
      for (const poly of g.coordinates as number[][][][]) for (const ring of poly) visit(ring);
    }
  }

  const midLat = ((minY + maxY) / 2) * (Math.PI / 180);
  const kx = Math.cos(midLat);
  const spanX = Math.max((maxX - minX) * kx, 1e-9);
  const spanY = Math.max(maxY - minY, 1e-9);
  const scale = Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  const project = (lng: number, lat: number): [number, number] => [
    offsetX + (lng - minX) * kx * scale,
    offsetY + (maxY - lat) * scale,
  ];

  return { width, height, bounds: { minX, minY, maxX, maxY }, project };
}

/** 把 GeoJSON 投影成屏幕坐标的 SVG path 与重心点，供首页迷你地图使用（不依赖 ECharts）。 */
export function buildMapShapes(geo: GeoCollection, width: number, height: number, padding = 8): MapShape[] {
  const { project } = projectCollection(geo, width, height, padding);
  const shapes: MapShape[] = [];

  for (const f of geo.features) {
    const g = f.geometry;
    const polygons =
      g.type === 'Polygon' ? [g.coordinates as number[][][]] : (g.coordinates as number[][][][]);

    let d = '';
    let cx = 0;
    let cy = 0;
    let pts = 0;

    for (const polygon of polygons) {
      for (const ring of polygon) {
        const coords: Array<[number, number]> = [];
        for (const pt of ring) {
          const lng = pt[0];
          const lat = pt[1];
          if (lng === undefined || lat === undefined) continue;
          coords.push(project(lng, lat));
        }
        d +=
          coords
            .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
            .join(' ') + ' Z ';
        for (const [x, y] of coords) {
          cx += x;
          cy += y;
          pts += 1;
        }
      }
    }

    if (pts > 0) shapes.push({ code: f.properties.code, d: d.trim(), cx: cx / pts, cy: cy / pts });
  }

  return shapes;
}

/** 单色系深浅：0 → 最浅，max → 深青。两城各自按本城最大值缩放。 */
export function shadeFor(count: number, max: number): string {
  const from = [239, 235, 225]; // --map-zero #EFEBE1
  const to = [18, 63, 59]; // --c-teal #123F3B
  if (count <= 0 || max <= 0) return 'rgb(239, 235, 225)';
  const t = Math.min(1, Math.max(0, count / max));
  const eased = 0.25 + 0.75 * t; // 有数据时至少有一点可辨识的深度
  const mix = from.map((c, i) => Math.round(c + ((to[i] ?? c) - c) * eased));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

export function maxCount(counts: Record<string, number>, codes: string[]): number {
  let max = 0;
  for (const code of codes) max = Math.max(max, counts[code] ?? 0);
  return max;
}
