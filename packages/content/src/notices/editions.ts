import { addDays, beijingDate, parseBeijingTime } from '@dut/domain';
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

export const exam = {
  eventId: 'dut-ncre-79-main',
  url: 'https://jxyxbzzx.dlut.edu.cn/info/1379/10093.htm',
  noticeTitle: '关于2027年3月全国计算机等级考试（NCRE）报名的通知',
  title: '全国计算机等级考试 · 主校区考点',
  publishedOn: '2026-12-22',
  opens: parseBeijingTime('2026-12-24', '10:00'),
  verifiedAt: '2026-12-30',
  day: '2027-01-13',
  time: '16:00',
  planTitle: '计算机等级考试 · 复核报名',
} as const;

export const exchange = {
  eventId: 'dut-worcester-2027-summer',
  url: 'https://dutdice.dlut.edu.cn/info/1007/22290.htm',
  noticeTitle: '（短期项目）2027年牛津大学伍斯特学院暑期证书课程报名通知',
  title: '牛津大学伍斯特学院暑期课程',
  publishedOn: '2026-12-17',
  verifiedAt: '2026-12-30',
  day: '2027-03-30',
  planTitle: '牛津暑期课程 · 复核申请',
  panjin: {
    url: 'https://panjin.dlut.edu.cn/info/1141/56194.htm',
    noticeTitle: '关于报名参加牛津大学2027年暑期课程的通知',
    publishedOn: '2026-12-18',
  },
} as const;

// The local seed owns the two action IDs and campus rules. Reconcile its dates with
// the public article before offering either step, including on the standalone site.
export const modeling = {
  eventId: 'mcm27',
  stepIds: ['mcm27-register', 'mcm27-pay'],
  url: 'https://chuangxin.dlut.edu.cn/info/1020/17247.htm',
  noticeTitle: '2027年美国大学生数学建模竞赛大连理工大学报名通知',
  title: '2027 年美赛大工报名通知',
  publishedOn: '2026-12-01',
  verifiedAt: '2026-12-30',
  day: '2026-12-31',
} as const;

export const editions = [registration, modeling, exam, exchange] as const;
export type Edition = (typeof editions)[number];
export const publications = (e: Edition) => (e === exchange ? [exchange, exchange.panjin] : [e]);
const byUrl = new Map<string, Edition>();
for (const e of editions) for (const p of publications(e)) byUrl.set(p.url, e);
export function editionFor(n: Notice) {
  for (const { row } of n.refs) {
    const edition = byUrl.get(row.url);
    if (edition) return edition;
  }
}
export function evidenceStatus(n: Notice) {
  const e = editionFor(n);
  if (!e) return 'unreviewed';
  if (n.disputed || n.archived || n.multiple || n.due !== e.day) return 'unverified';
  const sources = publications(e);
  for (const { row } of n.refs) {
    if (!byUrl.has(row.url)) continue;
    if (
      !sources.some(
        (p) =>
          p.url === row.url &&
          p.noticeTitle === row.title &&
          p.publishedOn === row.date &&
          row.due === e.day,
      )
    )
      return 'unverified';
  }
  return 'verified';
}

export function phase(e: Edition, now: number) {
  const date = beijingDate(now);
  if (date < e.publishedOn || ('opens' in e && now < e.opens)) return 'upcoming';
  if (date > e.day || ('time' in e && now >= parseBeijingTime(e.day, e.time))) return 'closed';
  return 'active';
}
export function nextBoundary(now: number) {
  return Math.min(...boundaries.filter((t) => t > now));
}
const boundaries = editions.flatMap((e) => [
  ...('opens' in e ? [e.opens] : []),
  ...('time' in e ? [parseBeijingTime(e.day, e.time)] : []),
]);

export const timing = (e: Edition) => e.day + ('time' in e ? ' ' + e.time + '（北京时间）' : '');
export function recommended(e: Edition, now: number) {
  if (phase(e, now) !== 'active') return '';
  if (e === modeling) return e.day;
  const today = beijingDate(now);
  return today === e.day ? today : addDays(e.day, -1);
}
export const provision = (e: Edition, panjin = false) => {
  if (e === exam) return '主校区考点接受本校和社会考生。请确认考点，提交报名后 24 小时内须完成缴费。';
  if (e === exchange)
    return panjin
      ? '盘锦校区全日制在读本科生、研究生，另核对校区申请条件。'
      : '大工在读本科生、研究生。请核对项目报名和校内申请两个流程。';
  if (e === modeling) return '凌水、盘锦适用，开发区另行通知。报名、缴费需分别完成。';
  return '2024 至 2026 级全日制本科生，请按原文核对。';
};
