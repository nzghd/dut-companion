import { isDate } from '@dut/domain';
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
export function calendarFile(
  task: Pick<Task, 'title' | 'date' | 'remindAt'>,
  now: number,
  nonce: string,
) {
  if (!/^[a-zA-Z0-9-]{16,64}$/.test(nonce)) throw Error('日历标识无效');
  const { title, date, remindAt } = task;
  if (remindAt === null && (!date || !isDate(date))) throw Error('请先给计划设置日期或提醒时间');
  if (!title.trim()) throw Error('计划名称不能为空');
  const timed = remindAt !== null;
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
  if (timed && remindAt > now)
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:PT0S',
      'DESCRIPTION:' + summary,
      'END:VALARM',
    );
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
