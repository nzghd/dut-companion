import { daysBetween, isDate } from '@dut/domain';
import snapshot from './catalogue.json';
import { compact, contestText, type Contest, type ContestPreferences, type Rule } from './model';
export const updated = snapshot.updated;
export const all: Contest[] = snapshot.items as unknown as Contest[];
const byID = new Map(all.map((x) => [x.id, x]));
export const findContest = (id: string) => byID.get(id);
export const phases = ['报名候选', '预告', '需晋级', '时间待核', '练习评测', '已截止'] as const;
export type Phase = (typeof phases)[number];
export function phase(c: Contest, today: string): Phase {
  if (c.practice) return '练习评测';
  if (!isDate(today)) return '时间待核';
  if (
    c.signup === 'ended' ||
    c.signup === 'closed' ||
    /报名已截止|已截止报名/.test(c.title) ||
    (c.deadline && c.deadline < today) ||
    (c.end && c.end < today)
  )
    return '已截止';
  if (c.restricted) return '需晋级';
  if (c.start && c.start > today) return '预告';
  if (c.deadline && isDate(c.deadline) && (c.signup === 'open' || c.openTo === c.deadline))
    return '报名候选';
  return c.signup === 'upcoming' && !c.start ? '预告' : '时间待核';
}
export const filters = [
  '报名候选',
  '7 天内截止',
  '有奖金',
  '新手友好',
  '实习机会',
  '提供算力',
  '已核验',
  '线上',
  '线下',
  '国内',
  '国际',
  '预告',
  '需晋级',
  '时间待核',
  '练习评测',
  '已截止',
  '只看收藏',
] as const;
export type Filter = (typeof filters)[number];
export const sorts = ['先看近期', '按偏好', '核验奖金', '按获奖队数'] as const;
export type Order = (typeof sorts)[number];
export const statuses = ['报名候选', '预告', '需晋级', '时间待核', '练习评测', '已截止', '7 天内截止'];
export function toggleFilter(active: Filter[], key: Filter) {
  if (active.includes(key)) return active.filter((k) => k !== key);
  const exclusive = [statuses, ['国际', '国内'], ['线上', '线下']].find((g) => g.includes(key));
  return [...active.filter((k) => !exclusive?.includes(k)), key];
}
export function cash(c: Contest) {
  if (c.cny != null) return c.cny > 0;
  return (
    c.prizeMode !== 'withhold' &&
    !!c.sourcePrize &&
    /(?:[¥￥$₹€£]\s*\d|[\d万千]元|现金奖|设奖金)/i.test(c.sourcePrize) &&
    !/(?:待定|未公布现金|不设奖金|无奖金|未确定)/.test(c.sourcePrize)
  );
}
export function filterContest(c: Contest, active: Filter[], today: string, favorites: string[]) {
  const status = phase(c, today);
  return active.every((f) => {
    switch (f) {
      case '7 天内截止':
        return status === '报名候选' && c.deadline && daysBetween(today, c.deadline) <= 7;
      case '有奖金':
        return cash(c);
      case '实习机会':
        return c.job?.note.includes('实习');
      case '新手友好':
        return c.beginner;
      case '提供算力':
        return c.compute === 'provided';
      case '已核验':
        return !!c.checked;
      case '只看收藏':
        return favorites.includes('contest:' + c.id);
      case '国内':
      case '国际':
        return c.region === f;
      case '线上':
      case '线下':
        return c.mode === f || c.mode === '混合';
      default:
        return status === f;
    }
  });
}
export const CANONICAL_AI = '全球校园人工智能算法精英大赛';
export const CANONICAL_MCM = '国际大学生数学建模竞赛';
function searchKey(c: Contest) {
  return contestText([
    c.title,
    c.id,
    c.org,
    c.category,
    ...(c.tags || []),
    c.city,
    c.region,
    c.mode,
    c.job?.note,
    c.deadline,
    c.compute === 'provided' ? '提供算力' : c.compute === 'low' ? '轻量 低算力' : '自备算力',
    c.beginner ? '入门 新手友好' : '',
    cash(c) ? '奖金' : '',
  ]);
}
const index = new Map(all.map((c) => [c.id, searchKey(c)]));
export function keywords(q: string) {
  return [
    ...new Set(
      q
        .split(/[\s,，、]+/)
        .map(compact)
        .filter(Boolean),
    ),
  ];
}
export function matchesContest(c: Contest, q: string) {
  const text = index.get(c.id) ?? searchKey(c);
  return keywords(q).every(text);
}
export function quota(c: Contest, today: string) {
  if (c.checked !== today || !c.board?.rank || c.slots == null || phase(c, today) !== '报名候选')
    return null;
  return c.slots / c.board.rank;
}
const weights: Record<ContestPreferences['focus'], number[]> = {
  均衡: [25, 25, 25, 25],
  方向: [55, 15, 15, 15],
  奖金: [15, 55, 15, 15],
  实习: [15, 15, 55, 15],
  名额: [15, 15, 15, 55],
};
export function fit(c: Contest, pref: ContestPreferences, today: string) {
  const q = keywords(pref.interests),
    hit = q.filter((k) => matchesContest(c, k));
  const ratio = quota(c, today);
  const parts = [
    q.length ? Number(!!hit.length) : null,
    c.cny == null ? null : Math.min(1, c.cny / 100000),
    c.job ? c.job.level / 4 : null,
    ratio == null ? null : Math.min(1, ratio * 10),
  ];
  const w = weights[pref.focus];
  const known = parts.reduce<number>((a, v, i) => a + (v == null ? 0 : w[i]), 0);
  const lower = Math.round(parts.reduce<number>((a, v, i) => a + (v ?? 0) * w[i], 0));
  return { hit, known, lower, upper: lower + 100 - known };
}
export function sortRows(rows: Contest[], sort: Order, today: string, pref: ContestPreferences) {
  const scores = new Map(rows.map((r) => [r.id, sort === '按偏好' ? fit(r, pref, today).lower : 0]));
  return [...rows].sort((a, b) => {
    const phaseDelta = phases.indexOf(phase(a, today)) - phases.indexOf(phase(b, today));
    const difference =
      sort === '核验奖金'
        ? (b.cny ?? -1) - (a.cny ?? -1)
        : sort === '按获奖队数'
          ? (b.awarded ?? -1) - (a.awarded ?? -1)
          : sort === '按偏好'
            ? scores.get(b.id)! - scores.get(a.id)!
            : 0;
    const dateDelta = (a.deadline || '9999').localeCompare(b.deadline || '9999');
    return (
      (sort === '按偏好' ? phaseDelta : 0) ||
      difference ||
      phaseDelta ||
      (phase(a, today) === '已截止' && a.deadline && b.deadline ? -dateDelta : dateDelta) ||
      a.title.localeCompare(b.title)
    );
  });
}
// Eligibility is specific to a season. Never carry the note into a re-listed event.
export function participation(c: Contest) {
  if (
    c.id !== 'devpost-32197' ||
    c.url !== 'https://nebiusaibuilderhackathon.devpost.com/' ||
    c.deadline !== '2027-03-11'
  )
    return null;
  return {
    url: 'https://nebiusaibuilderhackathon.devpost.com/rules',
    scope: '居住地限制 · 名单未列中国大陆',
    detail:
      '个人须达到居住地法定成年年龄，并居住在规则列明的地区。可个人参赛或组队，每位队员均须符合条件，团队要指定一名代表。人数上限请向主办方确认。',
    reviewed: '2026-12-29',
  };
}
export function linksFor(c: Contest) {
  const rules = participation(c);
  return [
    ...(c.url ? [['赛事主页', c.url] as const] : []),
    ...(rules ? [['参赛规则', rules.url] as const] : []),
    ...(c.refs || []),
  ].filter(([, url], i, a) => a.findIndex((p) => p[1] === url) === i);
}
// Links are confined to reviewed snapshot entries. Policy text cannot introduce a URL.
export function approvedContestLink(id: string, url: string) {
  const row = findContest(id);
  return (
    !!row &&
    linksFor(row).some((pair) => pair[1] === url) &&
    /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(url) &&
    !/[\\\s]/.test(url)
  );
}
export function contestTask(c: Contest, today: string) {
  if (!c.deadline || phase(c, today) !== '报名候选') return null;
  return {
    title: c.title + ' · 核对报名',
    date: c.deadline,
    sourceDate: c.deadline,
    sourceTitle: c.title,
    sourceId: 'contest-' + c.id,
    actionId: 'deadline-' + c.id,
    origin: 'contest:' + c.id,
  };
}
const aiNames = [CANONICAL_AI, '全球校园AI算法精英大赛'].map(compact);
const mcmNames = [
  CANONICAL_MCM,
  '美国大学生数学建模竞赛',
  '美国大学生数学建模比赛',
  'MCM/ICM',
  '美赛',
  'MCM',
  'ICM',
].map(compact);
export type Match = { rule: Rule; basis: '同名' | '别名' | '主赛事' | '赛道' };
const noMatch =
  /不含|不包括|不予|不计|除外|不得|取消|不认|不适用|未纳入|不推荐|未列入|不加分|不在|排除/;
export function matchRules(rows: Rule[], contest: 'mcm27' | Contest): Match[] {
  const hits: Match[] = [];
  for (const rule of rows) {
    if (noMatch.test(rule.title)) continue;
    const key = compact(rule.title);
    const edition = /^第[零一二三四五六七八九十百\d]+届|^20\d{2}年?/;
    const stated = key.match(edition)?.[0]?.replace(/年$/, '');
    const bare = key.replace(edition, '');
    // Never silently carry a season-specific recognition into a later edition.
    if (
      stated &&
      stated !==
        (contest === 'mcm27' ? '2027' : compact(contest.title).match(edition)?.[0]?.replace(/年$/, ''))
    )
      continue;
    if (contest === 'mcm27') {
      if (mcmNames.includes(bare) || /^(?:国际|美国)大学生数学建模竞赛(?:mcm|icm|mcmicm)$/.test(bare))
        hits.push({ rule, basis: /mcm|美国/.test(bare) ? '同名' : '别名' });
      continue;
    }
    const title = compact(contest.title);
    const org = compact(contest.org || '').replace(/组委会$/, '');
    if (key === title) hits.push({ rule, basis: '同名' });
    else if (bare.length >= 5 && (bare === org || (org === aiNames[0] && aiNames.includes(bare))))
      hits.push({ rule, basis: '主赛事' });
    else if (bare.length >= 5 && title.replace(edition, '') === bare)
      hits.push({ rule, basis: '同名' });
    else if (
      bare.length >= 5 &&
      /(?:大赛|竞赛|挑战赛|联赛|杯)$/.test(bare) &&
      title.replace(edition, '').startsWith(bare)
    )
      hits.push({ rule, basis: '赛道' });
  }
  return hits;
}
