import type { Locale, RegionCode } from '@yunqiao/shared';
import { DISTRICT_BY_CODE, REGIONS } from '@yunqiao/shared';

/** 分区显示名：优先用共享字典里的简/繁名，未知代码原样返回。 */
export function districtName(code: string, locale: Locale): string {
  const meta = DISTRICT_BY_CODE[code];
  if (!meta) return code;
  return locale === 'zh-TW' ? meta.nameZhTw : meta.nameZhCn;
}

export function regionName(region: RegionCode, locale: Locale): string {
  const meta = REGIONS.find((r) => r.code === region);
  if (!meta) return region;
  return locale === 'zh-TW' ? meta.nameZhTw : meta.nameZhCn;
}
