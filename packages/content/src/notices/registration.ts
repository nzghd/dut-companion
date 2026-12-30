import { addDays, beijingDate, parseBeijingTime, type Profile } from '@dut/domain';
import type { Notice } from './model';

// A reviewed, edition-specific action. Never infer a noon cutoff from a similar title.
const url = 'https://chuangxin.dlut.edu.cn/info/1020/17287.htm';
const day = '2027-01-08';
const time = '12:00';
export const registration = {
  eventId: 'dut-competition-17287',
  actionId: 'review-registration',
  url,
  origin: 'notice:' + url.slice('https://'.length),
  title: '第 26 届大工大学生程序设计竞赛',
  compactTitle: '第 26 届程序设计校赛',
  noticeTitle: '关于第二十六届大连理工大学大学生程序设计竞赛的通知',
  publishedOn: '2026-12-11',
  verifiedAt: '2026-12-30',
  day,
  time,
  deadline: parseBeijingTime(day, time),
  suggestedDay: addDays(day, -1),
  deadlineLabel: day + ' ' + time + '（北京时间）',
  planTitle: '程序设计校赛 · 复核报名',
} as const;

export function isRegistration(n: Notice) {
  return n.refs.some(({ row }) => row.url === registration.url);
}

// A replacement article, conflicting date or removed bookmark must not silently inherit this action.
export function verifiedRegistration(n: Notice | undefined) {
  return (
    !!n &&
    !n.archived &&
    !n.multiple &&
    n.due === day &&
    n.refs.some(
      ({ row }) =>
        row.url === url &&
        row.title === registration.noticeTitle &&
        row.date === registration.publishedOn &&
        row.due === day,
    )
  );
}

export function programmingStatus(profile: Profile, now: number, verified = true) {
  if (!verified || beijingDate(now) < registration.publishedOn) return 'unverified';
  if (now >= registration.deadline) return 'closed';
  if (profile.cohort !== null && (profile.cohort < 2024 || profile.cohort > 2026)) return 'outside';
  if (profile.cohort === null || profile.campus === 'unknown') return 'incomplete';
  return 'candidate';
}

export function programmingScope(profile: Profile, now: number, verified = true) {
  return {
    closed: '报名已截止',
    outside: '入学年级不符',
    incomplete: '校区或年级待确认',
    unverified: '报名信息待复核，请查看校方原文',
    candidate: '校区和年级相符，请确认全日制本科生身份',
  }[programmingStatus(profile, now, verified)];
}

export function reviewDate(today: string, now: number) {
  if (now >= registration.deadline || today > day || today < registration.publishedOn) return '';
  return today > registration.suggestedDay ? today : registration.suggestedDay;
}

export function activeDue(n: Notice, today: string, now: number) {
  if (n.archived || n.multiple) return false;
  if (isRegistration(n)) return verifiedRegistration(n) && !!reviewDate(today, now);
  return !!n.due && n.due >= today;
}
