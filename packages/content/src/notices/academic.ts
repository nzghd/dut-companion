import type { Notice } from './model';
import { addDays } from '@dut/domain';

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

export const returnMilestone = {
  eventId: 'dut-spring-2027',
  actionId: 'review-return',
  date: winter.registration,
  recommendedDate: addDays(winter.registration, -1),
  title: '返校 · 核对报到注册安排',
  sourceTitle: notices.get(schoolLeaveURL)!,
  origin: 'notice:' + schoolLeaveURL.slice(8),
  publishedOn: '2026-12-18',
  verifiedAt: '2026-12-30',
} as const;

export function validReturnNotice(n: Notice | undefined) {
  return (
    !!n &&
    !n.archived &&
    !n.multiple &&
    n.refs.some(
      ({ row }) =>
        row.url === schoolLeaveURL &&
        row.date === returnMilestone.publishedOn &&
        row.title === returnMilestone.sourceTitle,
    )
  );
}
export function returnDay(n: Notice | undefined, today: string) {
  if (!validReturnNotice(n) || today < returnMilestone.publishedOn || today > returnMilestone.date)
    return '';
  return today > returnMilestone.recommendedDate ? today : returnMilestone.recommendedDate;
}
export function isReturnPlan(t: { sourceId?: string | null; actionId?: string | null }) {
  return t.sourceId === returnMilestone.eventId && t.actionId === returnMilestone.actionId;
}
