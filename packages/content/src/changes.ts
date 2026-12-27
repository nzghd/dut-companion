type Identified = { id: string };

function uniqueRows<T extends Identified>(rows: readonly T[]) {
  const index = new Map(rows.map((row) => [row.id, row] as const));
  if (index.size !== rows.length) throw new Error('内容包中有重复的 ID，无法准确比较');
  return index;
}

/** Report edits in the order of the proposed document and deletions in the old order. */
export function diffById<T extends Identified>(
  previous: readonly T[],
  proposed: readonly T[],
  differs: (oldItem: T, newItem: T) => boolean,
) {
  const pending = uniqueRows(previous);
  const next = uniqueRows(proposed);
  const added: T[] = [];
  const changed: { before: T; after: T }[] = [];
  for (const [key, after] of next) {
    const before = pending.get(key);
    if (before === undefined) {
      added.push(after);
      continue;
    }
    pending.delete(key);
    if (differs(before, after)) changed.push({ before, after });
  }
  return { added, changed, removed: Array.from(pending.values()) };
}
