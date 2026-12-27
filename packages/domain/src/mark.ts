import { equivalents, initials, normalizeQuery, queryLimit, splitQuery, wordLimit } from './terms';

type Span = [from: number, until: number];

// Run normalization on a base plus its marks. Multiple folded letters can point to
// the same original span, for example “ﬁ” or a full-width e with a combining accent.
function positions(text: string) {
  const spans: Span[] = [];
  let flat = '';
  const clusters =
    /[\s\S][\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe00-\ufe0f\ufe20-\ufe2f]*/gu;
  for (const group of text.matchAll(clusters)) {
    const value = normalizeQuery(group[0]);
    const zone: Span = [group.index!, group.index! + group[0].length];
    for (let i = 0; i < value.length; i++) spans.push(zone);
    flat += value;
  }
  return { flat, spans };
}

export function highlightRanges(text: string, query: string): Span[] {
  if (!text || !query || query.length > queryLimit) return [];
  const key = normalizeQuery(query);
  if (!key) return [];
  const { flat, spans } = positions(text);
  const lit = new Uint8Array(text.length);

  function paint(start: number, length: number) {
    lit.fill(1, spans[start][0], spans[start + length - 1][1]);
  }
  function literal(term: string) {
    let any = false;
    for (const form of equivalents(term)) {
      let offset = flat.indexOf(form);
      while (offset >= 0) {
        paint(offset, form.length);
        any = true;
        offset = flat.indexOf(form, offset + 1);
      }
    }
    return any;
  }
  function part(term: string) {
    if (literal(term)) return true;
    const letters = initials(term, flat);
    for (const position of letters) paint(position, 1);
    return letters.length > 0;
  }

  if (!part(key)) {
    const words = splitQuery(query);
    if (words.length <= wordLimit) {
      for (const word of words) {
        if (part(word) || word.length < 4 || word.length > 16 || !/^[\u3400-\u9fff]+$/u.test(word))
          continue;
        // Only this label is available here. Mark the longest relevant piece at
        // each boundary, leaving words found in other fields unpainted.
        for (let from = 0; from <= word.length - 2;) {
          let stop = word.length;
          while (stop >= from + 2 && !part(word.slice(from, stop))) stop--;
          from = Math.max(from + 1, stop);
        }
      }
    }
  }
  const result: Span[] = [];
  for (let i = 0; i < lit.length;) {
    if (!lit[i]) {
      i++;
      continue;
    }
    const start = i;
    while (lit[i]) i++;
    result.push([start, i]);
  }
  return result;
}

export function truncate(text: string, limit: number) {
  if (limit <= 0) return '';
  if (text.length <= limit) return text;
  let cut = limit - 1;
  if (/[\ud800-\udbff]/.test(text.charAt(cut - 1))) cut--;
  return text.slice(0, cut) + '…';
}

export function excerpt(text: string, term: string) {
  if (text.length <= 56) return text;
  const position = highlightRanges(text, term)[0]?.[0] ?? 0;
  let start = Math.max(position - 10, 0);
  if (/[\udc00-\udfff]/.test(text.charAt(start))) start--;
  return start ? '…' + truncate(text.slice(start), 55) : truncate(text, 56);
}
