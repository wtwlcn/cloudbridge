/** 由于香港无夏令时，HKT 固定为 UTC+8，日期换算可以直接用偏移量。 */
export const HKT_OFFSET_MS = 8 * 60 * 60 * 1000;

/** 香港时间当天 00:00 对应的 UTC 时刻。 */
export function startOfTodayHkt(now = Date.now()): Date {
  const shifted = now + HKT_OFFSET_MS;
  const startShifted = Math.floor(shifted / 86_400_000) * 86_400_000;
  return new Date(startShifted - HKT_OFFSET_MS);
}

/** 把 UTC 时间转成香港日期字符串 YYYY-MM-DD。 */
export function toHktDate(date: Date): string {
  return new Date(date.getTime() + HKT_OFFSET_MS).toISOString().slice(0, 10);
}
