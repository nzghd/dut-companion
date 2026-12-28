import {
  addDays,
  isDate,
  mondayIndex,
  beijingDate,
  formatBeijingClock,
  parseBeijingTime,
} from '@dut/domain';
import type { Task } from './data/types';

/** Show a reminder-only plan on its Beijing day without modifying the saved personal date. */
export function taskDay(task: Task) {
  return task.date ?? (task.remindAt === null ? null : beijingDate(task.remindAt));
}

// An advance reminder is not the time of the event on a later, explicitly chosen day.
function timeOnDay(task: Task, day: string | null) {
  const at = task.remindAt;
  return at !== null && (!task.date || beijingDate(at) === day) ? at : Number.MAX_SAFE_INTEGER;
}

export function sortTasks(a: Task, b: Task) {
  const left = taskDay(a);
  const right = taskDay(b);
  return (
    Number(a.done) - Number(b.done) ||
    (left || 'z').localeCompare(right || 'z') ||
    timeOnDay(a, left) - timeOnDay(b, right) ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  );
}

export function plansOn(tasks: readonly Task[], day?: string) {
  return tasks.filter((task) => day === undefined || taskDay(task) === day).sort(sortTasks);
}

export function pendingDays(tasks: readonly Task[]) {
  return new Set(
    tasks
      .filter((t) => !t.done)
      .map(taskDay)
      .filter((day): day is string => !!day),
  );
}

export function homePlans(tasks: readonly Task[], today: string) {
  const next: Task[] = [];
  const last = addDays(today, 7);
  let pending = 0;
  for (const task of tasks) {
    if (task.done) continue;
    const day = taskDay(task);
    if (!day || day < today) pending++;
    else if (day <= last) next.push(task);
  }
  next.sort(sortTasks);
  return { next, pending };
}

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
