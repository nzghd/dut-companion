import { applicability } from './plans';
import type { Deadline, Profile, Seed } from './model';

export function deadlinesFor(seed: Seed, sourceId: string) {
  return seed.deadlines
    .filter((item) => item.sourceId === sourceId)
    .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate));
}

/** Preserve the selected day, otherwise prefer the earliest remaining deadline. */
export function deadlineFor(
  seed: Seed,
  sourceId: string,
  today: string,
  day?: string,
): Deadline | undefined {
  const items = deadlinesFor(seed, sourceId);
  if (day) return items.find((row) => row.deadlineDate === day);
  return items.find((row) => row.deadlineDate >= today) ?? items.at(-1);
}

/** A recommendation always points to a specific unadded and eligible action. */
export function nextAction(
  seed: Seed,
  profile: Profile,
  today: string,
  tasks: readonly { sourceId: string | null; actionId: string | null }[],
) {
  const indexed = new Map(seed.sources.map((s) => [s.id, s]));
  const plans = new Set(tasks.map((t) => t.sourceId + ':' + t.actionId));
  return seed.deadlines
    .filter((item) => {
      const source = indexed.get(item.sourceId);
      return (
        !!source &&
        !plans.has(item.sourceId + ':' + item.id) &&
        applicability(source, profile, today, item).eligible
      );
    })
    .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate))[0] as Deadline | undefined;
}
