import { isDate } from '@dut/domain';
export type Contest = {
  id: string;
  title: string;
  url?: string;
  org?: string;
  category: string;
  tags?: string[];
  mode: string;
  region: string;
  city?: string;
  compute: 'self' | 'provided' | 'low';
  start?: string;
  deadline?: string;
  end?: string;
  signup?: string;
  openTo?: string;
  practice?: boolean;
  restricted?: boolean;
  checked?: string;
  refs?: [string, string][];
  flags?: string[];
  corrected?: number;
  prizeMode: 'verified' | 'withhold' | 'originalCurrency' | 'source';
  sourcePrize?: string;
  cny?: number;
  scope?: string;
  pool?: { name: string; cny: number; parts: number };
  tiers?: [number, number][];
  slots?: number;
  listed?: number;
  counts?: number[];
  awarded?: number;
  board?: { stage: string; registered: number; rank: number; positive: number | null };
  final?: { stage: string; teams: number; winners: number };
  job?: { level: number; note: string };
  beginner?: boolean;
};
export type PageText = { page: number; text: string; scan: boolean };
export type Purpose = '推免' | '奖学金' | '校级建议' | '其他';
export type Rule = {
  title: string;
  page: number;
  number?: number;
  section?: string;
  level?: string;
  from?: string;
  through?: string;
  scan?: boolean;
  edited?: boolean;
};
export type Policy = {
  id: string;
  label: string;
  purpose: Purpose;
  faculty: string | null;
  cohort: number | null;
  kind: 'ai24' | 'math24' | 'general';
  pages: number;
  scans: number;
  rows: Rule[];
};
export type ContestPreferences = {
  interests: string;
  focus: '均衡' | '方向' | '奖金' | '实习' | '名额';
  certificate: string;
  active: string | null;
  lists: Policy[];
};
export function defaults(): ContestPreferences {
  return { interests: '', focus: '均衡', certificate: '', active: null, lists: [] };
}
export const compact = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s，,、.“”‘’（()）【】·—–_\-\/|｜:：]/g, '');
// Keep field and Latin word boundaries. Compact matching still handles mixed Chinese,
// digits and punctuation (for example 华为ICT and CAD2BIM).
export function contestText(fields: readonly (string | undefined)[]) {
  const values = fields.filter((v): v is string => !!v);
  const words = new Set(
    values
      .join(' ')
      .normalize('NFKC')
      .toLowerCase()
      .match(/[a-z]+/g),
  );
  const labels = values.map(compact);
  return (term: string) =>
    /^[a-z]{2,5}$/.test(term) ? words.has(term) : labels.some((s) => s.includes(term));
}

export const purposes: Purpose[] = ['推免', '奖学金', '校级建议', '其他'];
export const MAX_PDF = 16 * 1024 * 1024;
export const MAX_LISTS = 8;
export const MAX_ROWS = 500;
export function activeList(pref: ContestPreferences) {
  return pref.lists.find((p) => p.id === pref.active);
}
export function applicableRows(list: Policy, date: string) {
  if (!date) return list.rows;
  return list.rows.filter((r) => (!r.from || r.from <= date) && (!r.through || r.through >= date));
}

// Enforce the same bounded, text-only schema after native/web reopens. No
// document blobs, paths, link targets or unreviewed page text belong here.
/** Canonicalize both inputs before comparing them. The PDF parser and local
 * store intentionally construct fields in different orders. A re-import may
 * reuse the saved ID but cannot overwrite manual edits or a different scope. */
export function savePolicy(
  pref: ContestPreferences,
  draft: Policy,
  certificate: string,
): ContestPreferences {
  const old = validatePreferences(pref);
  const duplicate = old.lists.find(
    (p) => p.id !== draft.id && p.label === draft.label && p.purpose === draft.purpose,
  );
  if (duplicate && old.lists.some((p) => p.id === draft.id))
    throw Error('已有同名目录，请使用不同的名字。');
  const [list] = validatePreferences({
    ...defaults(),
    lists: [{ ...draft, id: duplicate?.id ?? draft.id }],
  }).lists;
  if (duplicate && JSON.stringify(duplicate) !== JSON.stringify(list)) {
    throw Error('已有同名目录，请区分名称，或在原目录中编辑。');
  }
  const lists = [list, ...old.lists.filter((p) => p.id !== list.id)];
  if (lists.length > MAX_LISTS) throw Error('已存 8 份目录，移除不用的目录后可继续导入。');
  return validatePreferences({ ...old, certificate, active: list.id, lists });
}

export function validatePreferences(v: ContestPreferences) {
  function check(ok: unknown): asserts ok {
    if (!ok) throw Error('竞赛目录记录无效，原有记录已保留。');
  }
  const string = (s: unknown, n: number) =>
    typeof s === 'string' && s.length <= n && !/[\x00-\x1f\x7f]/.test(s);
  check(v && string(v.interests, 100) && ['均衡', '方向', '奖金', '实习', '名额'].includes(v.focus));
  check(v.certificate === '' || isDate(v.certificate));
  check(Array.isArray(v.lists) && v.lists.length <= MAX_LISTS);
  check(new Set(v.lists.map((p) => p.id)).size === v.lists.length);
  check(v.active === null || v.lists.some((p) => p.id === v.active));
  const lists = v.lists.map((p) => {
    check(/^[a-zA-Z0-9_-]{1,50}$/.test(p.id) && string(p.label, 64) && p.label.trim());
    check(purposes.includes(p.purpose) && ['ai24', 'math24', 'general'].includes(p.kind));
    check(p.faculty === null || ['future-ai', 'math', 'software', 'other'].includes(p.faculty));
    check(p.cohort === null || (Number.isInteger(p.cohort) && p.cohort >= 1990 && p.cohort < 2100));
    check(
      Number.isInteger(p.pages) &&
        p.pages >= 1 &&
        p.pages <= 50 &&
        Number.isInteger(p.scans) &&
        p.scans >= 0 &&
        p.scans <= p.pages,
    );
    check(Array.isArray(p.rows) && p.rows.length > 0 && p.rows.length <= MAX_ROWS);
    const rows = p.rows.map((r) => {
      check(
        string(r.title, 150) &&
          r.title.trim() &&
          Number.isInteger(r.page) &&
          r.page >= 1 &&
          r.page <= p.pages,
      );
      check(!r.number || (Number.isInteger(r.number) && r.number > 0 && r.number < 10000));
      check((!r.section || string(r.section, 48)) && (!r.level || string(r.level, 8)));
      check((!r.from || isDate(r.from)) && (!r.through || isDate(r.through)));
      return {
        title: r.title,
        page: r.page,
        ...(r.number ? { number: r.number } : {}),
        ...(r.section ? { section: r.section } : {}),
        ...(r.level ? { level: r.level } : {}),
        ...(r.from ? { from: r.from } : {}),
        ...(r.through ? { through: r.through } : {}),
        ...(r.scan ? { scan: true } : {}),
        ...(r.edited ? { edited: true } : {}),
      };
    });
    const { id, label, purpose, faculty, cohort, kind, pages, scans } = p;
    return { id, label, purpose, faculty, cohort, kind, pages, scans, rows };
  });
  return {
    interests: v.interests,
    focus: v.focus,
    certificate: v.certificate,
    active: v.active,
    lists,
  };
}
