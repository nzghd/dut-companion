import { isDate, parseBeijingTime } from '@dut/domain';
import type { Task } from '../data/types';

// RFC 5545 folds at octets, not JS code units. Keep each Unicode scalar intact.
function fold(line: string) {
  const enc = new TextEncoder();
  let out = '',
    used = 0;
  for (const part of line) {
    const bytes = enc.encode(part).length;
    if (used + bytes > 75) {
      out += '\r\n ';
      used = 1;
    }
    out += part;
    used += bytes;
  }
  return out;
}
function text(input: string) {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/([;,])/g, '\\$1')
    .replace(/[\u0000-\u001f\u007f]/g, ' ');
}
const utc = (n: number) => new Date(n).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
type CalendarTask = Pick<Task, 'title' | 'date' | 'remindAt'>;

/** This shortcut only applies to saved all-day plans, and never changes the plan itself. */
export function previousEvening(task: CalendarTask, now: number) {
  if (!task.date || task.remindAt !== null) return null;
  const at = parseBeijingTime(task.date, '19:00') - 86400000;
  return at > now ? at : null;
}
export function calendarFile(
  task: CalendarTask,
  now: number,
  nonce: string,
  alarm?: 'previous-evening',
) {
  if (!/^[a-zA-Z0-9-]{16,64}$/.test(nonce)) throw Error('日历标识无效');
  const { title, date, remindAt } = task;
  if (remindAt === null && (!date || !isDate(date))) throw Error('请先给计划设置日期或提醒时间');
  if (!title.trim()) throw Error('计划名称不能为空');
  const timed = remindAt !== null;
  const prior = alarm === 'previous-evening' ? previousEvening(task, now) : null;
  if (alarm && prior === null) throw Error('前一晚的提醒不可用，请重新选择时间。');
  const summary = text(title);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DUT Companion//Personal plan//ZH',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:' + nonce + '@dut-companion.invalid',
    'DTSTAMP:' + utc(now),
    timed ? 'DTSTART:' + utc(remindAt) : 'DTSTART;VALUE=DATE:' + date!.replace(/-/g, ''),
    'SUMMARY:' + summary,
    'CLASS:PRIVATE',
    'TRANSP:TRANSPARENT',
  ];
  if ((timed && remindAt > now) || prior !== null)
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      prior !== null ? 'TRIGGER;VALUE=DATE-TIME:' + utc(prior) : 'TRIGGER:PT0S',
      'DESCRIPTION:' + summary,
      'END:VALARM',
    );
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
