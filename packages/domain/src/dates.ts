import type { Campus, Seed } from './model';

export interface Clock {
  now(): number;
}
export const systemClock: Clock = { now: () => Date.now() };

// Format the physical instant once, independent of the device's selected time zone.
let formatter: Intl.DateTimeFormat | undefined;
export function beijingDate(ms: number): string {
  if (!Number.isFinite(ms)) throw new RangeError('时间戳无效');
  try {
    formatter ??= new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Shanghai',
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(ms);
    const get = (unit: string) => parts.find((part) => part.type === unit)?.value.padStart(2, '0');
    const ymd = [get('year'), get('month'), get('day')].join('-');
    if (isDate(ymd)) return ymd;
  } catch {
    // Some mobile runtimes lack formatToParts or the time zone database.
  }
  // Fallback for contemporary China Standard Time only. Never use the device time zone.
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
}

// Civil dates have no time-of-day. Use UTC getters only as a Gregorian calendar calculator.
// The result never represents a UTC deadline or an instant for scheduling.
function calendarFields(ymd: string) {
  const [year, month, day] = ymd.split('-').map(Number);
  const fields = new Date(0);
  fields.setUTCFullYear(year, month - 1, day);
  return fields;
}

export function isDate(ymd: string): boolean {
  return (
    typeof ymd === 'string' &&
    /^[1-9]\d{3}-\d\d-\d\d$/.test(ymd) &&
    calendarFields(ymd).toISOString().slice(0, 10) === ymd
  );
}

function requireDate(ymd: string) {
  if (!isDate(ymd)) throw new RangeError('日期必须是有效的 YYYY-MM-DD');
  return calendarFields(ymd);
}

export function addDays(ymd: string, days: number): string {
  if (!Number.isInteger(days)) throw new RangeError('请使用整数天数');
  const fields = requireDate(ymd);
  fields.setUTCDate(fields.getUTCDate() + days);
  const result = fields.toISOString().slice(0, 10);
  if (!isDate(result)) throw new RangeError('超出日期范围');
  return result;
}

export function mondayIndex(ymd: string): number {
  return (requireDate(ymd).getUTCDay() + 6) % 7;
}

export function daysBetween(start: string, end: string): number {
  return (requireDate(end).getTime() - requireDate(start).getTime()) / 86400000;
}

export type CalendarDay = { label: string; term?: number; week?: number };
export function calendarAt(seed: Seed, ymd: string): CalendarDay {
  const missing = { label: '校历待更新' };
  if (!isDate(ymd)) return missing;
  const pause = seed.calendar.breaks.find((b) => b.from <= ymd && ymd <= b.through);
  if (pause) return { label: pause.name };
  const termWindow = seed.calendar.windows.find((w) => w.week1Monday <= ymd && ymd <= w.through);
  if (!termWindow) return missing;
  const { term, week1Monday } = termWindow;
  const week = Math.floor(daysBetween(week1Monday, ymd) / 7) + 1;
  const name = ['一', '二', '三'][term - 1] ?? String(term);
  return { term, week, label: `第${name}学期 · 第 ${week} 周` };
}

export function period7(seed: Seed, campus: Campus): [string, string] | null {
  return campus === 'unknown' ? null : seed.calendar.period7Example[campus];
}
