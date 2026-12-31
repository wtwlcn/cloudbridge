import { describe, expect, it } from 'vitest';
import { startOfTodayHkt, toHktDate } from './time';

describe('香港时间换算', () => {
  it('UTC 15:59 仍属于香港当天', () => {
    const now = Date.parse('2026-12-17T15:59:59.000Z'); // HKT 23:59:59
    expect(startOfTodayHkt(now).toISOString()).toBe('2026-12-16T16:00:00.000Z');
    expect(toHktDate(new Date(now))).toBe('2026-12-17');
  });

  it('UTC 16:00 起进入香港次日', () => {
    const now = Date.parse('2026-12-17T16:00:00.000Z'); // HKT 次日 00:00
    expect(startOfTodayHkt(now).toISOString()).toBe('2026-12-17T16:00:00.000Z');
    expect(toHktDate(new Date(now))).toBe('2026-12-18');
  });

  it('toHktDate 对普通日期返回当天', () => {
    expect(toHktDate(new Date('2026-12-13T12:00:00.000Z'))).toBe('2026-12-13');
  });
});
