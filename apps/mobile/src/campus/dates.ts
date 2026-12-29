import type { Campus, Seed } from '@dut/domain';
import type { Notice } from '@dut/content/src/notices/model';

// Deliberately separate the registrar's term boundaries from dated leave notices.
export const winter = {
  newYear: '2027-01-01',
  newYearThrough: '2027-01-03',
  undergrad: '2027-01-10',
  through: '2027-02-21',
  registration: '2027-02-22',
  classes: '2027-02-23',
} as const;
export type HolidayFocus = 'newYear' | 'undergrad' | 'registration' | 'classes';

export const schoolLeaveURL = 'https://kfqxqzhb.dlut.edu.cn/info/1071/2212.htm';
const notices = new Map([
  [schoolLeaveURL, '【转】关于2027年元旦及寒假安排的通知'],
  ['https://mp.weixin.qq.com/s/TJ32efc9Yp3cmTBD0gVyPQ', '关于2027年元旦及寒假安排的通知'],
  ['https://panjin.dlut.edu.cn/info/1141/56294.htm', '盘锦校区关于2027年元旦及寒假放假安排的通知'],
]);

export function leaveScope(n: Notice) {
  // Context for these three specific publications only, never a title-keyword inference.
  const hit = n.refs.find(({ row }) => notices.get(row.url) === row.title);
  return hit ? (hit.source.host === 'panjin' ? 'panjin' : 'university') : null;
}

export function preferLeave(items: Notice[], campus: Campus) {
  const expected = campus === 'panjin' ? 'panjin' : campus === 'kaifaqu' ? 'kfqxqzhb' : 'www';
  const rank = (n: Notice) => {
    if (!leaveScope(n)) return 3;
    if (n.refs.some((r) => r.source.host === expected)) return 0;
    return leaveScope(n) === 'university' ? 1 : 2;
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}

export function holidayQuery(input: string, today: string): HolidayFocus | null {
  const q = input.normalize('NFKC').replace(/\s/g, '');
  if (/20\d{2}/.test(q) ? /20(?!27)\d{2}/.test(q) : today < '2026-12-18' || today > winter.classes)
    return null;
  if (
    !/^(?:(?:大工|学校|校历|本科生?|研究生|学生|盘锦(?:校区)?|开发区(?:校区)?|凌水(?:校区)?|2027年?|今年|明年|什么时候|哪天|几[号日]|几月几号|元旦|及|和|寒假|放寒假|开学|春季|下学期|放假|假期|安排|日期|时间|通知|报到|注册|开始|结束|返校|上课|放几天|[?？]))+$/.test(
      q,
    )
  )
    return null;
  if (
    (q.includes('明年') && !today.startsWith('2026')) ||
    (q.includes('今年') && !today.startsWith('2027'))
  )
    return null;
  if (q.includes('元旦')) return 'newYear';
  if (q.includes('上课') && /下学期|开学|寒假|春季|返校/.test(q)) return 'classes';
  if (/返校|开学|报到|注册/.test(q)) return 'registration';
  return /寒假|放假|假期/.test(q) ? 'undergrad' : null;
}
export function holidayDay(date: string): HolidayFocus | null {
  if (date >= winter.newYear && date <= winter.newYearThrough) return 'newYear';
  if (date >= winter.undergrad && date <= winter.through) return 'undergrad';
  if (date === winter.registration) return 'registration';
  if (date === winter.classes) return 'classes';
  return null;
}
export function academicWinter(seed: Seed) {
  if (seed.calendar.academicYear !== '2026-2027') return;
  return seed.calendar.breaks.find((b) => b.name === '寒假' && b.from.startsWith('2027-01-'));
}
export function range(from: string, through: string) {
  const short = (date: string) => Number(date.slice(5, 7)) + ' 月 ' + Number(date.slice(8)) + ' 日';
  return short(from) + ' 至 ' + short(through);
}
