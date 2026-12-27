import { diffById } from '../src/changes';
import { readAndCheck, reportError, seedPath } from './report';

// Editorial review only. Never rewrite the bundled release or the personal database.
function compare<T extends { id: string }>(before: T[], after: T[]) {
  const { added, changed, removed } = diffById(
    before,
    after,
    (a, b) => JSON.stringify(a) !== JSON.stringify(b),
  );
  return {
    added: added.map((row) => row.id),
    changed: changed.map(({ before, after }) => ({
      id: before.id,
      fields: Object.keys({ ...before, ...after }).filter(
        (key) => JSON.stringify(before[key as keyof T]) !== JSON.stringify(after[key as keyof T]),
      ),
    })),
    removed: removed.map((row) => row.id),
  };
}
try {
  const [candidate, base = seedPath] = process.argv.slice(2);
  if (!candidate) {
    console.error('用法 pnpm content:diff <待复核.json> [旧版本.json]');
    process.exitCode = 1;
  } else {
    const old = readAndCheck(base),
      next = readAndCheck(candidate);
    const changed = diffById(
      old.deadlines,
      next.deadlines,
      (a, b) => a.deadlineDate !== b.deadlineDate,
    );
    console.log(
      JSON.stringify(
        {
          from: old.asOf,
          to: next.asOf,
          sources: compare(old.sources, next.sources),
          courses: compare(old.courses, next.courses),
          guides: compare(old.guides, next.guides),
          steps: compare(
            old.guides.flatMap((g) => g.steps),
            next.guides.flatMap((g) => g.steps),
          ),
          deadlines: compare(old.deadlines, next.deadlines),
          datesToConfirm: changed.changed.map(({ before, after }) => ({
            id: before.id,
            from: before.deadlineDate,
            to: after.deadlineDate,
          })),
          calendarChanged: JSON.stringify(old.calendar) !== JSON.stringify(next.calendar),
          campusLabelsChanged: JSON.stringify(old.campusLabels) !== JSON.stringify(next.campusLabels),
        },
        null,
        2,
      ),
    );
  }
} catch (error) {
  reportError(error);
}
