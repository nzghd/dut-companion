import { addDays, beijingDate, isDate } from '@dut/domain';
import { editionFor, exchange, exam, evidenceStatus, modeling, phase, recommended } from './editions';
import {
  activeDue,
  isRegistration,
  registration,
  reviewDate,
  verifiedRegistration,
} from './registration';
import { channels, coreIds, registry } from './sources';
import {
  articleURL,
  type Notice,
  type Preferences,
  type Feed,
  mark,
  marked,
  preferences,
  wxLink,
} from './model';

export const noticeDay = (iso: string) => (iso ? beijingDate(Date.parse(iso)) : '尚无记录');
export const important = (n: Notice, today: string, now = Date.now()) =>
  !!(n.due && n.due <= addDays(today, 7) && activeDue(n, today, now)) ||
  /(?:紧急|重要通知|延期|调整|更正|变更|停电|停水|考试安排|选课|放假|补报|补选)/.test(n.title);
export const follows = (n: Notice, p: Preferences) =>
  p.topics.includes(n.topic) || n.refs.some((r) => p.follows.includes(r.source.host));
export const focused = (n: Notice) =>
  n.refs.some(
    (r) =>
      ![
        'perdep',
        'gonghui',
        'ltgl',
        'ctfd',
        'inv',
        'shineikfb',
        'gjzgb',
        'xkb',
        'huanghai',
        'iac',
      ].includes(r.source.host),
  ) &&
  !/(?:年度考核|师德师风|副教授|领导班子|岗位评|专业技术岗位|绩效考核|诚邀.*英才|人才招聘|全球招聘|教师招聘|民主生活会|高层次人才|校领导|处级干部|值班表|教师教学|教工|教职工|职称评|委托单|采购项目|科级干部|教师岗位|辅导员招聘|干部任职|干部提任)/.test(
    n.title,
  );
export const focusFilter = (xs: Notice[], studentOnly: boolean, p: Preferences) =>
  studentOnly ? xs.filter((n) => focused(n) || follows(n, p) || marked(n, p.saved)) : xs;
const belongsToFaculty = (s: { host: string; name: string }, faculty?: string | null) =>
  !!faculty &&
  (s.name === faculty ||
    (faculty === 'future-ai' && ['aihub', 'futureschool'].includes(s.host)) ||
    (faculty === 'math' && s.host === 'math') ||
    (faculty === 'software' && s.host === 'ss'));

// A source match says who published the notice. It cannot determine who is eligible.
export function facultyUpdates(items: Notice[], faculty: string | null, today: string) {
  if (!faculty || faculty === 'other') return [];
  const since = addDays(today, -13);
  return items.filter(
    (n) =>
      !n.archived &&
      focused(n) &&
      n.refs.some(
        ({ row, source }) =>
          belongsToFaculty(source, faculty) && row.date && row.date >= since && row.date <= today,
      ),
  );
}

export const subscriptionIds = (p: Preferences, faculty = '') =>
  channels
    .filter((s) => coreIds.includes(s.id) || p.follows.includes(s.host) || belongsToFaculty(s, faculty))
    .map((s) => s.id);
export function composeRead(p: Preferences, seen: Notice[]) {
  return seen.reduce((q, x) => mark(q, x, 'read', true), p);
}
export function validateOpen(sourceId: string, url: string) {
  const s = registry.get(sourceId);
  if (!s || !url || typeof url !== 'string') return false;
  return url === s.url || articleURL(s, url) === url;
}
export const dateLabel = (day: string | null, today: string) => {
  if (!day) return '日期待核实';
  return day === today
    ? '今天'
    : day === addDays(today, -1)
      ? '昨天'
      : day.startsWith(today.slice(0, 4))
        ? Number(day.slice(5, 7)) + '月' + Number(day.slice(-2)) + '日'
        : day;
};
export const linkLabel = (url: string) => (wxLink(url) ? '校方转载 · 微信原文' : '校方原文');
export function metadata(n: Notice) {
  return n.refs[0].source.name + (n.refs.length > 1 ? ' 等 ' + n.refs.length + ' 个来源' : '');
}
export function watchSummary(xs: Notice[], p: Preferences, day: string, now = Date.now()) {
  const unread = xs.filter((n) => !n.archived && follows(n, p) && !marked(n, p.read));
  return { unread: unread.length, urgent: unread.filter((n) => important(n, day, now)).length };
}
export function stale(feed: Feed, now: number) {
  return channels.some((c) => {
    const b = feed.channels[c.id];
    return !b?.seen || b.state !== 'ok' || now - Date.parse(b.seen) > 7 * 864e5;
  });
}
export const resetPrefs = (p: Preferences) =>
  preferences({ ...p, saved: [], read: [], follows: [], topics: [], auto: false });
export function planFor(n: Notice, today: string, now = Date.now()) {
  const edition = editionFor(n);
  if (edition === exam || edition === exchange) {
    return {
      title: edition.planTitle,
      date: activeDue(n, today, now) ? recommended(edition, now) : '',
      origin: 'notice:' + n.key,
    };
  }
  if (isRegistration(n)) {
    return {
      title: registration.planTitle,
      date: verifiedRegistration(n) ? reviewDate(today, now) : '',
      origin: registration.origin,
    };
  }
  return {
    title: n.title.slice(0, 100),
    date: n.due && activeDue(n, today, now) ? n.due : '',
    origin: 'notice:' + n.key,
  };
}
function escapeField(s: string) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[,;]/g, (c) => '\\' + c);
}
function fold(line: string) {
  const enc = new TextEncoder();
  let chars = '',
    width = 0;
  for (const c of line) {
    const n = enc.encode(c).length;
    if (width + n > 74) {
      chars += '\r\n ';
      width = 1;
    }
    chars += c;
    width += n;
  }
  return chars;
}
export function calendarFile(n: Notice, date: string, now: number, step?: 'register' | 'pay') {
  const edition = editionFor(n);
  const trusted = edition && evidenceStatus(n) === 'verified';
  if (step && (!trusted || edition !== modeling || phase(edition, now) !== 'active'))
    throw Error('报名信息已变化，请重新核对。');
  const ref = n.refs[0];
  if (!ref || !validateOpen(ref.source.id, ref.row.url) || !isDate(date) || !/^20\d\d-/.test(date))
    throw Error('请先确认日期和来源');
  const stamp = new Date(now).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const compact = (d: string) => d.replace(/-/g, '');
  const key = trusted && edition === exchange ? exchange.url.slice(8) : n.key;
  const identity = encodeURIComponent(key + (step ? '#' + step : '')) + '@dut-companion.local';
  const title = step
    ? '2027 美赛 · ' + (step === 'pay' ? '缴费' : '报名')
    : trusted && edition && 'planTitle' in edition
      ? edition.planTitle
      : n.title;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DUT Companion//Campus Notices//ZH',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:' + identity,
    'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + compact(date),
    'DTEND;VALUE=DATE:' + compact(addDays(date, 1)),
    'SUMMARY:' + escapeField(title),
    'DESCRIPTION:' + escapeField(metadata(n) + ' · 个人安排，具体时间以原通知为准。\n' + ref.row.url),
    'URL:' + ref.row.url,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
