import type { Guide, Seed } from '@dut/domain';
import type { Snapshot, Task } from './data/types';

/** A finished cursor is a bookmark for review only after every step is complete. */
export function resumeStep(g: Guide, state: Pick<Snapshot, 'steps' | 'cursors'>) {
  const cursor = g.steps.find((step) => step.id === state.cursors[g.id]);
  if (cursor && !state.steps.includes(cursor.id)) return cursor;
  return g.steps.find((step) => !state.steps.includes(step.id)) ?? cursor ?? g.steps[0];
}

export function stepPlan(tasks: readonly Task[], guideId: string, stepId: string) {
  return tasks.find((t) => t.origin === 'guide:' + guideId && t.actionId === 'step-' + stepId);
}

// Used only on the first visit. A suggested guide never changes official eligibility.
export function introGuides(seed: Seed, cohort: number | null, today: string) {
  if (!cohort) return [];
  const year = Number(today.slice(0, 4));
  const fall = seed.calendar.windows.find((w) => w.term === 1 && w.week1Monday.startsWith(year + '-'));
  const start = fall?.week1Monday ?? year + '-09-01';
  const elapsed = year - Number(today < start) - cohort;
  const ids =
    elapsed < 1
      ? []
      : elapsed === 1
        ? ['study', 'contest']
        : elapsed === 2
          ? ['recommend', 'papers']
          : ['exam', 'papers'];
  return ids.flatMap((id) => seed.guides.filter((g) => g.id === id));
}
