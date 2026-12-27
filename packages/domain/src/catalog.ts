import type { Seed } from './model';
import {
  abbreviates,
  equivalents,
  normalizeQuery,
  queryLimit,
  scorePieces,
  splitQuery,
  wordLimit,
} from './terms';
import { excerpt } from './mark';

export type SearchHit = {
  type: 'course' | 'guide' | 'source';
  id: string;
  title: string;
  score: number;
  reason?: string;
};

type Category = 'action' | 'heading' | 'alias' | 'tag' | 'detail' | 'related' | 'short';
type Field = { kind: Category; label: string; key: string };
type Document = Pick<SearchHit, 'type' | 'id' | 'title'> & {
  order: number;
  fields: Field[];
};
type Catalogue = {
  postings: Map<string, Document[]>;
  aliases: Set<string>;
};
type Evidence = { field: Field; term: string; points: number };

// The content repository swaps the entire immutable Seed on import or rollback.
const indexes = new WeakMap<Seed, Catalogue>();

function prepare(seed: Seed): Catalogue {
  const cached = indexes.get(seed);
  if (cached) return cached;
  const postings = new Map<string, Document[]>();
  const aliases = new Set<string>();
  const pool = new Map<string, Field>();
  let ordinal = 0;
  const documents: Document[] = [];

  function register(type: Document['type'], item: { id: string; title: string }) {
    const doc: Document = { type, id: item.id, title: item.title, fields: [], order: ordinal++ };
    documents.push(doc);
    function add(kind: Category, ...labels: string[]) {
      for (const label of labels) {
        const token = kind + '\u0000' + label;
        let field = pool.get(token);
        if (!field) {
          field = { kind, label, key: normalizeQuery(label) };
          pool.set(token, field);
        }
        if (field.key) doc.fields.push(field);
        if (kind === 'alias') aliases.add(field.key);
      }
    }
    add('heading', doc.title);
    return add;
  }

  // Topic links are deliberately narrower than a synonym group. A general
  // competition or modelling tag alone is insufficient to infer MCM eligibility.
  function topics(add: ReturnType<typeof register>, tags: string[]) {
    add('tag', ...tags);
    if (tags.includes('美赛')) add('related', 'MCM', 'ICM');
    if (tags.includes('建模')) add('related', '数模');
  }
  for (const course of seed.courses) {
    const add = register('course', course);
    add('alias', ...course.aliases);
    add('detail', course.exercise);
  }
  for (const guide of seed.guides) {
    const add = register('guide', guide);
    topics(add, guide.keywords);
    for (const step of guide.steps) {
      // Keep a short link label distinct from an explanatory sentence.
      add(step.task.length <= 8 ? 'related' : 'detail', step.task);
      add('detail', step.hint);
    }
  }
  const actions = new Map<string, string[]>();
  for (const task of seed.deadlines) {
    let labels = actions.get(task.sourceId);
    if (!labels) actions.set(task.sourceId, (labels = []));
    labels.push(task.title, task.deadlineDate);
  }
  for (const source of seed.sources) {
    const add = register('source', source);
    topics(add, source.keywords);
    add('related', source.publisher);
    add('detail', source.scopeNote, source.note);
    add('action', ...(actions.get(source.id) ?? []));
    if (source.cohort) add('detail', '入学年级' + source.cohort + '级');
    if (source.admissionYear) add('detail', '招生年度' + source.admissionYear + '年');
    if (source.eventYear) add('detail', '赛事年份' + source.eventYear);
    const tags = new Set(source.keywords);
    if (tags.has('论文') && tags.has('写作')) add('related', '论文软件');
    if (tags.has('接收') && tags.has('推免')) add('related', '目标院校接收');
    if (tags.has('保研') && tags.has('推免') && !tags.has('接收')) add('related', '本院推荐');
  }

  // A sparse inverted index. Documents have only one posting per distinct
  // character regardless of how often that character occurs in their fields.
  for (const doc of documents) {
    const alphabet = new Set(doc.fields.map((f) => equivalents(f.key).join('')).join(''));
    for (const c of alphabet) {
      const list = postings.get(c);
      if (list) list.push(doc);
      else postings.set(c, [doc]);
    }
  }
  const result = { aliases, postings };
  indexes.set(seed, result);
  return result;
}

const priority: Record<Category, [number, number]> = {
  action: [48, 48],
  heading: [120, 90],
  alias: [110, 64],
  tag: [75, 60],
  detail: [48, 48],
  related: [48, 48],
  short: [55, 55],
};

function description({ field, term }: Evidence): string | undefined {
  switch (field.kind) {
    case 'heading':
      return undefined;
    case 'alias':
      return '别名 · ' + field.label;
    case 'short':
      return '简称 · ' + field.label;
    case 'tag':
      return '关键词 · ' + field.label;
    case 'action':
      return excerpt(field.label, term);
    case 'related':
      if (field.key === term) return '关联词 · ' + field.label;
  }
  return excerpt(field.label, term);
}

function evaluate(doc: Document, aliases: Set<string>, key: string, words: string[]) {
  const memo = new Map<string, Evidence | null>();
  function find(term: string): Evidence | null {
    const previous = memo.get(term);
    if (previous !== undefined) return previous;
    let best: Evidence | null = null;
    const forms = equivalents(term);
    let exactTags = 0;
    for (const form of forms) {
      for (const field of doc.fields) {
        const exact = field.key === form;
        if (!exact && !field.key.includes(form)) continue;
        // Keep controlled categories atomic when both long and short tags exist.
        if (
          !exact &&
          field.kind === 'tag' &&
          equivalents(field.key)[0] !== field.key &&
          doc.fields.some((other) => other.kind === 'tag' && other.key === equivalents(field.key)[0])
        )
          continue;
        const points = priority[field.kind][exact ? 0 : 1];
        if (exact && field.kind === 'tag') exactTags++;
        if (!best || points > best.points) best = { field, points, term: form };
      }
    }
    if (best && best.field.kind === 'tag' && exactTags > 1) best.points++;
    if (!best && !aliases.has(term) && abbreviates(term, doc.fields[0].key)) {
      best = { term, points: priority.short[0], field: { kind: 'short', label: term, key: term } };
    }
    memo.set(term, best);
    return best;
  }
  const direct = find(key);
  if (direct)
    return { score: (direct.field.kind === 'short' ? 0 : 200) + direct.points, evidence: direct };
  if (!words.length || words.length > wordLimit) return null;
  const covered: Evidence[] = [];
  for (const word of words) {
    // A one-letter brand prefix such as "i" must share a boundary with
    // its next character. Otherwise any occurrence in "ICM" would be sufficient.
    if (
      /^[a-z]$/.test(word) &&
      key.startsWith(word) &&
      !doc.fields.some((f) => f.key.includes(key.slice(0, 2)))
    )
      return null;
    const whole = find(word);
    if (whole) {
      covered.push(whole);
      continue;
    }
    const pieces = scorePieces(word, (part) => find(part)?.points ?? 0);
    if (!pieces) return null;
    for (const piece of pieces) covered.push(find(piece)!);
  }
  if (
    !covered.some(
      (m) =>
        m.field.kind !== 'action' &&
        m.field.kind !== 'detail' &&
        (m.field.kind !== 'related' || m.term === m.field.key),
    )
  )
    return null;
  // The title is already displayed. Explain the least obvious part of a compound hit.
  const evidence = covered.reduce((left, right) => (left.points <= right.points ? left : right));
  // Multiple fields establish relevance, not additional rank. After hits
  // contained in a heading, keep the curated order across different sections.
  const matchesAction = doc.fields.some(
    (f) => f.kind === 'action' && covered.some((item) => f.key.includes(item.term)),
  );
  const score = covered.every((item) => item.field.kind === 'heading') ? 100 : matchesAction ? 95 : 80;
  return { score, evidence };
}

export function search(seed: Seed, query: string): SearchHit[] {
  if (!query || query.length > queryLimit) return [];
  const key = normalizeQuery(query);
  if (!key) return [];
  const { postings, aliases } = prepare(seed);
  const candidates = new Set<Document>();
  // Start from the rarest character. For the two equivalent pairs take the
  // union so that a heading containing only one of the spellings remains visible.
  const words = splitQuery(query);
  for (const form of equivalents(key)) {
    let narrow: Document[] | undefined;
    for (const c of form) {
      const list = postings.get(c) ?? [];
      if (!narrow || list.length < narrow.length) narrow = list;
    }
    for (const row of narrow ?? []) candidates.add(row);
  }
  const ranked: { order: number; hit: SearchHit }[] = [];
  for (const doc of candidates) {
    const match = evaluate(doc, aliases, key, words);
    if (!match) continue;
    const { type, title, id, order } = doc;
    const hit: SearchHit = { type, title, id, score: match.score };
    const reason = description(match.evidence);
    if (reason && !doc.fields[0].key.includes(key)) hit.reason = reason;
    ranked.push({ order, hit });
  }
  ranked.sort((a, b) => b.hit.score - a.hit.score || a.order - b.order);
  return ranked.map((row) => row.hit);
}
