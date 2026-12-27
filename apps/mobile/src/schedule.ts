import {
  addDays,
  isDate,
  mondayIndex,
  beijingDate,
  formatBeijingClock,
  parseBeijingTime,
} from '@dut/domain';
import type { Task } from './data/types';

export const pad = (x: number) => String(x).padStart(2, '0');
export function parseReminder(date: string, hour: string) {
  // Explicit China offset, only for a user-selected instant. Never supply a notice cutoff time.
  const timestamp = parseBeijingTime(date, hour);
  return Number.isFinite(timestamp) ? timestamp : null;
}
export function reminderFields(ms: number) {
  return { day: beijingDate(ms), time: formatBeijingClock(ms) };
}
export function timeLabel(ms: number) {
  const { day, time } = reminderFields(ms);
  return day + ' ' + time;
}
export function reminderLabel(task: Task) {
  if (task.remindAt === null) return '';
  if (task.done) return '完成后已取消提醒';
  switch (task.reminderStatus) {
    case 'scheduled':
      return '已安排提醒 · ' + timeLabel(task.remindAt);
    case 'denied':
      return '通知权限未开启，待办已保留';
    case 'failed':
      return '提醒未能排期，请重试';
    case 'elapsed':
      return '提醒时间已过';
    case 'unavailable':
      return '当前环境不支持系统提醒，待办已保留';
    default:
      return '未安排提醒';
  }
}
export function shiftMonth(value: string, delta: number) {
  const [year, month] = value.split('-').map(Number);
  const n = year * 12 + month - 1 + delta;
  const y = Math.floor(n / 12);
  if (y < 1000 || y > 9999) return value;
  return y + '-' + pad((n % 12) + 1) + '-01';
}
export function monthCells(date: string) {
  const first = date.slice(0, 8) + '01';
  const start = mondayIndex(first);
  let count = 31;
  while (count > 28 && !isDate(first.slice(0, 8) + count)) count--;
  return Array.from({ length: Math.ceil((start + count) / 7) * 7 }, (_, i) =>
    i < start || i >= start + count ? null : addDays(first, i - start),
  );
}
export const shortDay = (value: string) =>
  Number(value.slice(5, 7)) + ' 月 ' + Number(value.slice(8)) + ' 日';
export function calendarTimeValue(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length < 3) return digits;
  return digits.slice(0, 2) + ':' + digits.slice(2);
}
export function calendarDateValue(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  return (
    digits.slice(0, 4) +
    (digits.length > 4 ? '-' + digits.slice(4, 6) : '') +
    (digits.length > 6 ? '-' + digits.slice(6) : '')
  );
}
