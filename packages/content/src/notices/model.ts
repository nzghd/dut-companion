import { addDays, isDate } from '@dut/domain';
import { editionFor, evidenceStatus } from './editions';
import { activeDue } from './registration';
import { channels, registry, topics, type Source, type Topic, type Area } from './sources';

export interface Story {
  title: string;
  url: string;
  date: string | null;
  due?: string; // always a candidate for human review, never the publication date
  checked?: string; // last detail page consulted, in Beijing civil time
}
export type Condition = 'ok' | 'failed' | 'layout' | 'restricted' | 'offline';
export interface Batch {
  at: string;
  seen: string | null;
  state: Condition;
  rows: Story[];
}
export interface Feed {
  v: 1;
  channels: Record<string, Batch>;
}
export const freshFeed = (): Feed => ({ v: 1, channels: {} });
export const statusName: Record<Condition, string> = {
  ok: '已更新',
  failed: '连接失败',
  layout: '列表待核对',
  restricted: '原站限制',
  offline: '未联网',
};
export const wxLink = (url: string) => /^https:\/\/mp\.weixin\.qq\.com\/s\/[\w-]{10,64}$/.test(url);
// Only literal public article routes are supported. External links are never fetched by the collector.
export function articleURL(s: Source, raw: string): string | null {
  if (typeof raw !== 'string' || raw.length > 360 || /[\s\\\x00-\x1f\u007f@%#]/.test(raw)) return null;
  if (wxLink(raw)) return ['www', 'houqin', 'dangan', 'xinli'].includes(s.host) ? raw : null;
  const prefix = 'https://' + s.host + '.dlut.edu.cn/';
  const u = raw.match(/^https?:\/\/([a-z0-9-]+)\.dlut\.edu\.cn\/(.*)$/);
  const host = u?.[1] || s.host;
  if (
    host !== s.host &&
    !(s.host === 'www' && host === 'gs') &&
    !(s.host === 'fldpj' && host === 'teach')
  )
    return null;
  const path = u ? u[2] : raw.replace(/^(?:\/|(?:\.{1,2}\/){1,6})/, '');
  if (/^info\/\d{3,7}\/\d{2,10}\.html?$/.test(path)) return 'https://' + host + '.dlut.edu.cn/' + path;
  if (
    host === 'teach' &&
    /^(?:(?:zhongyaotonggao|jiaoxuewenjian|qitawenjian)\/(?:ny|wenjian)\.jsp|ny\.jsp)\?urltype=news\.NewsContentUrl&wbtreeid=(?:1016|1082|1081|1206)&wbnewsid=\d{2,10}$/.test(
      path,
    )
  )
    return 'https://teach.dlut.edu.cn/' + path;
  if (
    host === 'scidep' &&
    /^content\.jsp\?urltype=news\.NewsContentUrl&wbtreeid=1022&wbnewsid=\d{1,10}$/.test(path)
  )
    return prefix + path;
  if (
    host === 'perdep' &&
    /^tynry\.jsp\?urltype=news\.NewsContentUrl&wbtreeid=1141&wbnewsid=\d{1,10}$/.test(path)
  )
    return prefix + path;
  if (
    host === 'xsc' &&
    /^con\.jsp\?urltype=news\.NewsContentUrl&wbtreeid=\d{4}&wbnewsid=\d{1,10}$/.test(path)
  )
    return prefix + path;
  return null;
}
export function cleanTitle(t: string) {
  return t
    .replace(/[\x00-\x1f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[>·•●◆\s►◇]+/, '')
    .trim();
}
// Do not redistribute individual reviews, travel, disciplinary or other personal disclosures.
const personalAnnouncement =
  /(?:纪律处分|职称评|师德|师风|思想政治表现|学术行为|政治表现|诚信审查|任前公示|转正公示|干部考察|出访|因公出|团组(?!织)|回国总结|赴.{1,80}(?:公示|报告)|公示.{0,40}(?:出国|赴|访问)|学位撤销|学籍异动|信访|讣告|领取失物|开除|违规处理|销户|处理决定|情况通报|退学|档案资料征集|等(?:[\d一二三四五六七八九十百多余]+)(?:名|位|人)|等(?:申请|同学|老师|教师)|逝世|同志|先生|女士|立案|涉事|追悼|催缴|欠费|失信|关于[\u4e00-\u9fff]{2,4}(?:同学|老师|教授|研究员|拟获|拟任|晋升|转入|辞职)|发展党员.*公示|入党积极分子.*公示|教职工.*公示|人员考察|学术不端|(?:困难补助|经济困难|大病补助|入党|助学贷款|低保|处分|贫困生|资助认定).*(?:名单|公示|认定结果)|惩戒|学籍处理|任职|任免|任命|做客|入党.*公示|政审|思想品德.*公示|党籍|候选人事迹|事迹展示|应聘.*公示|受助人信息|公示.*投票|推荐人选.*事迹|导师资格.*名单|长期离校|失联学生)/;
export function acceptableTitle(text: string) {
  return (
    typeof text === 'string' &&
    text.length >= 5 &&
    text.length <= 156 &&
    cleanTitle(text) === text &&
    !personalAnnouncement.test(text.normalize('NFKC').replace(/\s+/g, '')) &&
    !/[<>]|(?:1[3-9]\d{9})|(?:\d{10,})|(?:[\w.-]+@[\w.-]+\.[a-z]+)|(?:\d{6,}[*]{2,})|(?:[\u4e00-\u9fff]{2,4}同学(?:的|等|申请))|寻物启事|失物招领|处分决定|违纪处理|学籍注销|退学处理|身份证号|联系电话|催缴|验证码|系统提示|统一身份认证|无权访问/i.test(
      text,
    )
  );
}
export function validDay(v: unknown): v is string {
  return typeof v === 'string' && isDate(v) && v >= '2000-01-01' && v < '2100-01-01';
}
export function checkFeed(raw: unknown): Feed {
  const o = raw as Feed;
  if (!o || o.v !== 1 || !o.channels || typeof o.channels !== 'object' || Array.isArray(o.channels))
    throw Error('通知格式不匹配');
  const value = freshFeed();
  const iso = (s: unknown): s is string =>
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString() === s;
  for (const [key, b] of Object.entries(o.channels)) {
    const s = registry.get(key);
    if (
      !s ||
      !b ||
      !iso(b.at) ||
      !(b.seen === null || iso(b.seen)) ||
      typeof b.state !== 'string' ||
      !Object.hasOwn(statusName, b.state) ||
      !Array.isArray(b.rows) ||
      b.rows.length > 60 ||
      (b.seen && b.seen > b.at) ||
      (b.state === 'ok' && (b.at !== b.seen || !b.rows.length)) ||
      (!b.seen && b.rows.length)
    )
      throw Error('通知来源或状态无法校验');
    const rows = b.rows.map((r) => {
      if (
        !r ||
        !acceptableTitle(r.title) ||
        typeof r.url !== 'string' ||
        !r.url ||
        r.url !== articleURL(s, r.url) ||
        !(r.date === null || validDay(r.date)) ||
        (r.due !== undefined && (!validDay(r.due) || (r.date && r.due < r.date))) ||
        (r.checked !== undefined && !validDay(r.checked))
      )
        throw Error('通知条目无法校验');
      return {
        title: r.title,
        url: r.url,
        date: r.date,
        ...(r.due ? { due: r.due } : {}),
        ...(r.checked ? { checked: r.checked } : {}),
      };
    });
    value.channels[key] = { seen: b.seen, at: b.at, state: b.state, rows };
  }
  return value;
}
export function combine(base: Feed, update: Feed) {
  const result = { ...base.channels };
  for (const [k, b] of Object.entries(update.channels)) {
    const old = result[k];
    if (!old || b.at >= old.at)
      result[k] =
        old?.seen && (!b.seen || b.seen < old.seen) ? { ...b, seen: old.seen, rows: old.rows } : b;
  }
  return { v: 1 as const, channels: result };
}
const rules: [Topic, RegExp][] = [
  ['奖助评优', /奖学金|助学|奖助|资助|勤工|困难补助|评奖|评优|评先|三好学生|优秀毕业生/],
  ['实习就业', /就业|实习|招聘|双选|宣讲会|选调生|招录|生源信息|求职|择业/],
  [
    '升学交流',
    /推免|推荐免试|硕士研究生|博士研究生|招生|考研|研招|复试|留学|大学.{0,14}暑期.{0,4}课程|交换生|国际交流|公派|访学|出国|夏令营|冬令营/,
  ],
  [
    '竞赛科研',
    /竞赛|比赛|大赛|挑战杯|训练计划|国创|科创|科研|创新创业|双创|立项|结题|创新项目|基金项目|征集项目/,
  ],
  [
    '教务考试',
    /选课|调课|修读|重修|教务|停课|课程|教学|成绩|考试|考务|补考|英语.{0,3}级|答辩|毕业设计|毕业论文|学分|学籍|开课|培养方案|学位|转专业|分流/,
  ],
  [
    '校园服务',
    /放假|开馆|开放安排|校车|图书馆|维修|停电|停水|医保|缴费|后勤|网络维护|宿舍|校园卡|服务时间|报到|注册|寒假安排|暑假安排|供暖/,
  ],
  [
    '活动讲座',
    /社会实践|活动|志愿者|讲座|论坛|训练营|培训|研讨会|沙龙|报告会|学术报告|交流会|展览|招募|读书会/,
  ],
];
export function getTopic(title: string, s: Source) {
  return rules.find(([, r]) => r.test(title))?.[0] ?? s.topic;
}
export interface Citation {
  source: Source;
  row: Story;
  state: Condition;
}
export interface Notice {
  key: string;
  title: string;
  date: string | null;
  due?: string;
  multiple: boolean;
  disputed?: boolean;
  archived?: boolean;
  refs: Citation[];
  topic: Topic;
}
export function normalize(s: string) {
  return s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
}
const normTitle = (s: string) =>
  normalize(s)
    .replace(/^(?:【(?:转载|转发|转发通知)】|(?:转载|转发)[:：]?)/, '')
    .replace(/[《》“”"'‘’]/g, '');
export const storyKey = (url: string) => url.replace(/^https:\/\//, '');
export function collect(feed: Feed): Notice[] {
  const groups: Notice[] = [];
  const urls = new Map<string, Notice>();
  const titles = new Map<string, Notice>();
  for (const source of channels) {
    const b = feed.channels[source.id];
    if (!b) continue;
    for (const row of b.rows) {
      const k = normTitle(row.title);
      const candidate = titles.get(k);
      const close =
        candidate &&
        row.date &&
        candidate.date &&
        Math.abs(Date.parse(row.date) - Date.parse(candidate.date)) <= 14 * 864e5;
      const duplicate =
        close &&
        k.length >= 14 &&
        !candidate?.refs.some((r) => r.source.host === source.host && r.row.url !== row.url);
      let card = urls.get(row.url) ?? (duplicate ? candidate : undefined);
      if (!card) {
        card = {
          key: storyKey(row.url),
          title: row.title,
          date: row.date,
          refs: [],
          topic: getTopic(row.title, source),
          multiple: false,
        };
        groups.push(card);
        titles.set(k, card);
      }
      urls.set(row.url, card);
      const repeated = card.refs.find((r) => r.source.id === source.id && r.row.url === row.url);
      if (repeated) {
        const previous = repeated.row;
        // Duplicate links are common. Never prefer the first by accident if their facts conflict.
        if (previous.due !== row.due || previous.title !== row.title || previous.date !== row.date) {
          card.multiple = true;
          delete card.due;
        }
        continue;
      }
      card.refs.push({ source, row, state: b.state });
      if (row.date && row.date > (card.date || '')) card.date = row.date;
      if (row.due && !card.multiple) {
        if (!card.due || card.due === row.due) card.due = row.due;
        else {
          card.multiple = true;
          delete card.due;
        }
      }
    }
  }
  // Different offices can publish separate articles for one verified procedure.
  // Surface a disagreement in either article on both, without joining their text or scope.
  const disputed = new Set(groups.filter((n) => evidenceStatus(n) === 'unverified').map(editionFor));
  if (disputed.size) for (const n of groups) if (disputed.has(editionFor(n))) n.disputed = true;
  return groups.sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || a.key.localeCompare(b.key),
  );
}
export const modes = ['最新', '关注', '未读', '已收藏', '快截止'] as const;
export interface Filters {
  q: string;
  topic: Topic | '';
  host: string;
  area: Area | '';
  grade: string;
  major: string;
  mode: (typeof modes)[number];
}
export function initialFilters(): Filters {
  return { q: '', topic: '', host: '', area: '', grade: '', major: '', mode: '最新' };
}
interface Clip {
  sourceId: string;
  title: string;
  date: string | null;
  url: string;
  also: string[];
}
export interface Preferences {
  clips: Clip[];
  saved: string[];
  read: string[];
  follows: string[];
  topics: Topic[];
  auto: boolean;
}
export const defaults = (): Preferences => ({
  clips: [],
  read: [],
  saved: [],
  follows: [],
  topics: [],
  auto: false,
});
export function preferences(raw: unknown): Preferences {
  const p = raw as Preferences;
  const strings = (xs: unknown, cap: number) =>
    Array.isArray(xs)
      ? [...new Set(xs.filter((x): x is string => typeof x === 'string' && x.length < 380))].slice(
          0,
          cap,
        )
      : [];
  const saved = strings(p?.saved, 500),
    clips: Clip[] = [];
  // Retain only approved public metadata. A deadline never survives removal from the live index.
  const kept = new Set(saved);
  if (Array.isArray(p?.clips))
    for (const item of p.clips.slice(0, 500)) {
      const s = registry.get(item?.sourceId);
      if (
        !s ||
        typeof item?.url !== 'string' ||
        item.url !== articleURL(s, item.url) ||
        !kept.has(storyKey(item.url)) ||
        !acceptableTitle(item.title) ||
        !(item.date === null || validDay(item.date))
      )
        continue;
      clips.push({
        sourceId: s.id,
        title: item.title,
        url: item.url,
        date: item.date,
        also: strings(item.also, 10).filter((k) => kept.has(k)),
      });
    }
  return {
    clips,
    saved,
    read: strings(p?.read, 4000),
    follows: strings(p?.follows, 240).filter((h) => channels.some((c) => c.host === h)),
    topics: strings(p?.topics, 8).filter((t): t is Topic => topics.includes(t as Topic)),
    auto: p?.auto === true,
  };
}
export const marked = (n: Notice, keys: string[]) =>
  n.refs.some((r) => keys.includes(storyKey(r.row.url)));
export const toggle = (xs: string[], x: string) =>
  xs.includes(x) ? xs.filter((a) => a !== x) : [x, ...xs];
export function mark(p: Preferences, n: Notice, what: 'read' | 'saved', on: boolean) {
  const keys = n.refs.map((r) => storyKey(r.row.url));
  const related = (clip: Clip) =>
    keys.includes(storyKey(clip.url)) || clip.also.some((k) => keys.includes(k));
  const clips = p.clips.filter((clip) => what !== 'saved' || !related(clip));
  const removed =
    what === 'saved' ? p.clips.filter(related).flatMap((c) => [storyKey(c.url), ...c.also]) : [];
  const exclude = new Set([...keys, ...removed]);
  if (what === 'saved' && on) {
    const first = n.refs[0];
    clips.unshift({
      sourceId: first.source.id,
      url: first.row.url,
      title: first.row.title,
      date: first.row.date,
      also: keys.slice(1),
    });
  }
  return preferences({
    ...p,
    clips,
    [what]: [...(on ? keys : []), ...p[what].filter((k) => !exclude.has(k))],
  });
}
export function withSaved(items: Notice[], p: Preferences) {
  if (!p.clips.length) return items;
  const live = new Set(items.flatMap((n) => n.refs.map((r) => storyKey(r.row.url))));
  const archived: Notice[] = [];
  for (const clip of p.clips) {
    const source = registry.get(clip.sourceId),
      key = storyKey(clip.url);
    if (
      !source ||
      live.has(key) ||
      clip.also.some((k) => live.has(k)) ||
      articleURL(source, clip.url) !== clip.url
    )
      continue;
    const row: Story = { title: clip.title, date: clip.date, url: clip.url };
    archived.push({
      key,
      title: row.title,
      date: row.date,
      multiple: false,
      archived: true,
      refs: [{ source, row, state: 'offline' }],
      topic: getTopic(row.title, source),
    });
    live.add(key);
  }
  return [...items, ...archived];
}
const tokenize = (q: string) => q.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);
const priority = { title: 0, source: 1, topic: 2 };
function matchFields(n: Notice, terms: string[], title: string) {
  let reason: keyof typeof priority = 'title';
  for (const term of terms) {
    // “开题报告提交通知” contains the characters 交通 across a word boundary.
    const field = term.startsWith('交通') ? title.replace(/提交(?=通知|通告|通报)/g, '提') : title;
    if (field.includes(term)) continue;
    if (
      n.refs.some(
        ({ source }) =>
          normalize(source.name).includes(term) || normalize(source.section).includes(term),
      )
    ) {
      if (reason === 'title') reason = 'source';
    } else if (n.topic.includes(term)) reason = 'topic';
    else return null;
  }
  return reason;
}
export function noticeMatch(n: Notice, q: string) {
  return matchFields(n, tokenize(q), normalize(n.title));
}
export function filter(items: Notice[], f: Filters, p: Preferences, today: string, now = Date.now()) {
  const query = tokenize(f.q);
  const ranks = new Map<Notice, number>();
  const limit = addDays(today, 7);
  const list = items.filter((n) => {
    if (n.archived && f.mode !== '已收藏') return false;
    const text = normalize(n.title);
    const following =
      p.topics.includes(n.topic) || n.refs.some((r) => p.follows.includes(r.source.host));
    if (
      (f.mode === '关注' && !following) ||
      (f.mode === '未读' && marked(n, p.read)) ||
      (f.mode === '已收藏' && !marked(n, p.saved)) ||
      (f.mode === '快截止' && (!n.due || n.due > limit || !activeDue(n, today, now)))
    )
      return false;
    if (f.topic && f.topic !== n.topic) return false;
    if (
      (f.area || f.host) &&
      !n.refs.some(({ source: s }) => (!f.host || f.host === s.host) && (!f.area || f.area === s.area))
    )
      return false;
    if (f.grade && !text.includes(normalize(f.grade).replace(/级$/, '') + '级')) return false;
    if (f.major) {
      const major = normalize(f.major);
      if (
        !text.includes(major) &&
        !n.refs.some(
          ({ source }) =>
            normalize(source.name).includes(major) || normalize(source.section).includes(major),
        )
      )
        return false;
    }
    if (!query.length) return true;
    const reason = matchFields(n, query, text);
    if (!reason) return false;
    ranks.set(n, priority[reason]);
    return true;
  });
  if (f.mode === '快截止') return list.sort((a, b) => a.due!.localeCompare(b.due!));
  return query.length ? list.sort((a, b) => ranks.get(a)! - ranks.get(b)!) : list;
}
export function stats(feed: Feed) {
  const batches = channels.filter((c) => feed.channels[c.id]?.rows.length);
  const seen = batches.map((c) => feed.channels[c.id].seen || '').sort();
  return {
    units: new Set(batches.map((b) => b.host)).size,
    usable: batches.length,
    success: batches.filter((c) => feed.channels[c.id].state === 'ok').length,
    earliest: seen[0] || '',
    latest: seen.at(-1) || '',
  };
}
