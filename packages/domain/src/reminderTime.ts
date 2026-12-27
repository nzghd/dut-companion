import { isDate } from './dates';

// Contemporary school reminders use China Standard Time. A date by itself has no clock time.
const offsetMinutes = 8 * 60;
const minutesPerDay = 24 * 60;

export function parseBeijingTime(day: string, wallTime: string) {
  if (!isDate(day) || !/^[0-2][0-9]:[0-5][0-9]$/.test(wallTime)) return NaN;
  const [hours, minutes] = wallTime.split(':').map(Number);
  if (hours >= 24) return NaN;
  const utcMinutes = hours * 60 + minutes - offsetMinutes;
  return Date.parse(day + 'T00:00:00Z') + utcMinutes * 60000;
}

export function formatBeijingClock(instant: number) {
  if (!Number.isFinite(instant)) throw new RangeError('时间戳无效');
  const minute = Math.floor(instant / 60000) + offsetMinutes;
  const withinDay = ((minute % minutesPerDay) + minutesPerDay) % minutesPerDay;
  return [Math.floor(withinDay / 60), withinDay % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}
