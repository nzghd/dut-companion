import { normalizeQuery, splitQuery } from '@dut/domain';
import { community } from './community';
import { publicPages } from './public';
import { originals } from './original';
import {
  subjects,
  subjectIds,
  type Category,
  type Channel,
  type Material,
  type SubjectId,
} from './subjects';

export { subjects, subjectIds, sections, channels, categories, checkedOn, isSubject } from './subjects';
export type { Material, Channel, Category, SubjectId } from './subjects';

export type StudyFilters = {
  query?: string;
  subject?: SubjectId;
  channel?: Channel;
  category?: Category;
  softwareOnly?: boolean;
  savedOnly?: boolean;
};

const indexed = new Map<string, Material>();
export const allMaterials: readonly Material[] = Object.freeze(
  [...publicPages, ...community, ...originals].map((row) => {
    if (indexed.has(row.id) || !/^[a-z][a-z0-9-]*$/.test(row.id)) throw Error('资料编号异常 ' + row.id);
    indexed.set(row.id, Object.freeze(row));
    return row;
  }),
);
export const findMaterial = (id: string) => indexed.get(id);
export const studyKey = (item: Material) => 'study:' + item.id;

// Navigation, text search, the imported PDFs and content updates can only supply an ID.
// The immutable bundled record owns the exact URL. Browser dispatch never accepts a free-form URL.
export function materialUrl(id: string) {
  const row = findMaterial(id);
  if (!row?.url || row.exercise) return;
  return row.url;
}
export function findFolder(subject: string, repository: string, name: string) {
  return community.find(
    (m) =>
      m.category === '目录' &&
      m.subject === subject &&
      m.location === name &&
      m.repository === repository,
  );
}
export function labelFor(item: Material) {
  if (item.repository && item.category === '目录') return '课程目录 · 学生社区';
  const name = subjects[item.subject].title;
  const provider = item.exercise
    ? '原创'
    : item.provider
        .replace(' · 中国大学 MOOC', '')
        .replace('威斯康星大学麦迪逊分校 · 作者主页', '作者主页');
  return [
    item.title === name ? null : name,
    item.exercise ? '离线练习' : item.format || item.category,
    provider,
  ]
    .filter(Boolean)
    .join(' · ');
}

const lookup = allMaterials.map((item) => {
  const s = subjects[item.subject];
  const names = [s.title, ...s.aliases].map(normalizeQuery).sort((a, b) => b.length - a.length);
  const title = normalizeQuery(item.title);
  const tags = [
    item.provider,
    item.location,
    item.keywords,
    item.category,
    item.channel,
    item.format,
    item.url?.split('/')[2],
    item.note,
    item.exercise?.question,
  ]
    .filter((t): t is string => !!t)
    .map(normalizeQuery);
  return { item, names, title, tags };
});

function matchWeight(token: string, row: (typeof lookup)[number]): number {
  const { title, names, tags } = row;
  if (title === token) return 14;
  if (names.includes(token)) return 9;
  if (title.includes(token)) return 11;
  const alias = names.find((n) => token.startsWith(n) && token.length > n.length);
  if (alias) {
    const rest = token.slice(alias.length);
    if (title.includes(rest)) return 10;
    if (tags.some((v) => v.includes(rest))) return 7;
  }
  if (names.some((v) => v.includes(token))) return 6;
  return tags.some((v) => v.includes(token)) ? 4 : 0;
}

const courseNames = subjectIds
  .flatMap((subject) =>
    [subjects[subject].title, ...subjects[subject].aliases].map((v) => ({
      subject,
      name: normalizeQuery(v),
    })),
  )
  .sort((a, b) => b.name.length - a.name.length);

function reviewIntent(text: string, subject?: SubjectId) {
  const name = courseNames.find((c) => text.startsWith(c.name))?.name;
  const rest = text.slice(name?.length ?? 0).replace(/[?!！？。]+$/u, '');
  const paper =
    /^(?:(?:期末)?(?:历年|往年|去年|往届)(?:期末)?(?:真题|试题|考题|试卷|卷子|卷|题)|期末(?:真题|试题|考题|试卷|卷子|卷|题)|真题|试卷)(?:及答案|答案)?$/u.test(
      rest,
    );
  if (
    !paper &&
    !/^(?:救命|速成|挂科怎么办|怎么复习|考前突击|复习|期末|期末复习|重点|期末重点|期末复习重点|复习重点|期末速成|期末救命|期末考点|知识点总结)$/u.test(
      rest,
    )
  )
    return;
  const courses = name
    ? courseNames.filter((c) => c.name === name).map((c) => c.subject)
    : subject
      ? [subject]
      : [];
  if (courses.length) return { courses, paper };
}

function reviewScore(item: Material) {
  if (/期末|复习重点/.test(item.title)) return 7;
  if (item.exercise || item.category === '习题') return 6;
  if (item.category === '笔记' || item.category === '讲义') return 5;
  return item.category === '目录' ? 3 : 2;
}

export function searchMaterials(
  { query = '', subject, category, channel, softwareOnly, savedOnly }: StudyFilters = {},
  favorites: readonly string[] = [],
): { items: Material[]; hint?: string } {
  const text = normalizeQuery(query);
  // 数据结构 is a subtopic of the algorithm shelf, not a synonym for every slide there.
  const ds = /^(?:(?:软院|软件学院)的?)?数据结构(?:与算法)?/.exec(text);
  const intent = ds ? reviewIntent(text.slice(ds[0].length), 'algo') : reviewIntent(text, subject);
  const terms = [
    ...new Set(query.normalize('NFKC').trim().split(/\s+/u).map(normalizeQuery).filter(Boolean)),
  ];
  const mixed = [...new Set(splitQuery(query))];
  const matches: { item: Material; score: number }[] = [];
  const suggestions: Material[] = [];
  for (const row of lookup) {
    const { item } = row;
    if (
      (subject && item.subject !== subject) ||
      (category && item.category !== category) ||
      (channel && item.channel !== channel) ||
      (softwareOnly && item.repository !== 'ssdut') ||
      (savedOnly && !favorites.includes(studyKey(item)))
    )
      continue;
    if (row.title === text) {
      matches.push({ item, score: Number.MAX_SAFE_INTEGER });
      continue;
    }
    if (intent) {
      if (!intent.courses.includes(item.subject)) continue;
      if (ds && !row.title.includes('数据结构') && !row.tags.some((tag) => tag.includes('数据结构')))
        continue;
      // A historical exercise or a folder is not evidence of an exam paper.
      if (intent.paper && !/真题|往年试题|历年试题|期末试卷/.test(item.title)) {
        suggestions.push(item);
        continue;
      }
      matches.push({ item, score: reviewScore(item) });
      continue;
    }
    let score = tokenScore(terms, row);
    if (score < 0 && mixed.length > terms.length) score = tokenScore(mixed, row);
    if (score < 0) continue;
    // Course-level searches suggest a landing page before the historical files.
    const rank =
      item.channel === '校方'
        ? 5
        : item.category === '目录'
          ? 4
          : item.exercise
            ? 3
            : item.channel === '开放'
              ? 2
              : 1;
    matches.push({ item, score: score * 10 + rank });
  }
  if (!matches.length && suggestions.length)
    return {
      items: suggestions.sort((a, b) => reviewScore(b) - reviewScore(a)),
      hint: '当前范围暂未收录这门课的历年真题。以下是同课复习资料。',
    };
  const items = matches.sort((a, b) => b.score - a.score).map((x) => x.item);
  if (
    intent &&
    !intent.paper &&
    items.length &&
    text.includes('期末') &&
    !items.some((m) => m.title.includes('期末'))
  )
    return { items, hint: '当前范围暂无标注“期末”的资料。以下是同课复习资料。' };
  return { items };
}

function tokenScore(terms: string[], row: (typeof lookup)[number]) {
  let score = 0;
  for (const term of terms) {
    const gain = matchWeight(term, row);
    if (!gain) return -1;
    score += gain;
  }
  return score;
}

export function findMaterials(filters: StudyFilters = {}, favorites: readonly string[] = []) {
  return searchMaterials(filters, favorites).items;
}

// A second way to study when the original site is unavailable. Keep the same subject.
export function relatedMaterials(row: Material) {
  const candidates = findMaterials({ subject: row.subject }).filter((m) => m.id !== row.id);
  const result: Material[] = [];
  for (const ch of ['原创', '校方', '开放', '社区']) {
    const alternative = candidates.find(
      (m) =>
        m.channel === ch &&
        m.id !== row.folderId &&
        (!row.repository || row.repository !== m.repository),
    );
    if (alternative) result.push(alternative);
  }
  return result.slice(0, 3);
}
