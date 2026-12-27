/** Rules common to the offline catalogue and its search result labels. */
export const queryLimit = 160;
export const wordLimit = 12;

export const normalizeQuery = (input: string) =>
  input.normalize('NFKC').toLowerCase().replace(/\s+/gu, '');

const han = /[\u3400-\u9fff\uf900-\ufaff]/u;

export function splitQuery(input: string) {
  const words: string[] = [];
  let active: boolean | undefined;
  for (const letter of input.normalize('NFKC').toLowerCase()) {
    if (/\s/u.test(letter)) {
      active = undefined;
      continue;
    }
    const cjk = han.test(letter);
    if (active === cjk) words[words.length - 1] += letter;
    else words.push(letter);
    active = cjk;
  }
  return words;
}

const groups = [
  ['竞赛', '比赛'],
  ['数模', '数学建模'],
];
export function equivalents(key: string) {
  return groups.find((g) => g.includes(key)) ?? [key];
}

// Offsets are UTF-16 indices, suitable for Text and String.slice on all platforms.
export function initials(short: string, title: string): number[] {
  if (short.length < 2 || short.length >= title.length || short[0] !== title[0]) return [];
  const indices: number[] = [];
  let cursor = 0;
  for (const character of short) {
    if (!han.test(character)) return [];
    const found = title.indexOf(character, cursor);
    if (found < 0) return [];
    indices.push(found);
    cursor = found + character.length;
  }
  return indices;
}

export const abbreviates = (short: string, title: string) => initials(short, title).length > 0;

/**
 * Walk possible boundaries of a short, uninterrupted Chinese phrase.
 * The caller supplies a per-field utility. Compare complete readings by covered
 * character weight, then prefer fewer cuts. A single leftover character is never accepted.
 */
export function scorePieces(phrase: string, utility: (part: string) => number): string[] | null {
  if (phrase.length < 4 || phrase.length > 16 || !Array.from(phrase).every((c) => han.test(c)))
    return null;
  let best: string[] | null = null;
  let high = -Infinity;
  const edges = new Map<number, { end: number; part: string; points: number }[]>();
  function choices(start: number) {
    const known = edges.get(start);
    if (known) return known;
    const links = [];
    for (let end = start ? phrase.length : phrase.length - 2; end >= start + 2; end--) {
      if (end === phrase.length - 1) continue;
      const part = phrase.slice(start, end);
      const weight = utility(part);
      if (weight > 0) links.push({ end, part, points: weight * part.length });
    }
    edges.set(start, links);
    return links;
  }
  const stack: string[] = [];
  function visit(start: number, score: number) {
    if (start === phrase.length) {
      const merit = score - stack.length / 32;
      if (merit > high) {
        best = stack.slice();
        high = merit;
      }
      return;
    }
    for (const option of choices(start)) {
      stack.push(option.part);
      visit(option.end, score + option.points);
      stack.pop();
    }
  }
  visit(0, 0);
  return best;
}
