import { bank, letters } from './calculus';
import type { CourseId } from './courses';
import { structures } from './structures';
export const banks = { calculus: bank, structures };
export type Papers = Partial<Record<CourseId, Attempt>>;

export type Attempt = {
  course: CourseId;
  form: 'a' | 'b';
  ids: number[];
  answers: Partial<Record<number, number>>;
  started: number;
  deadline: number;
  finished?: number;
  position: number;
};
export function begin(now: number, retry?: Attempt, course: CourseId = 'calculus'): Attempt {
  const key = retry?.course ?? course;
  const errors = retry && retry.finished !== undefined ? result(retry).missed : [];
  const ids = errors.length ? errors : banks[key].map((_, i) => i);
  return {
    course: key,
    form: retry?.form === 'a' ? 'b' : 'a',
    ids,
    answers: {},
    started: now,
    deadline: now + ids.length * 120000,
    position: 0,
  };
}
export function finish(attempt: Attempt, now: number) {
  if (attempt.finished !== undefined) return attempt;
  return { ...attempt, finished: Math.max(attempt.started, Math.min(now, attempt.deadline)) };
}
export function tick(attempt: Attempt, now: number) {
  return now >= attempt.deadline ? finish(attempt, now) : attempt;
}
export function choose(attempt: Attempt, option: number, now: number) {
  const live = tick(attempt, now);
  if (live.finished !== undefined || !Number.isInteger(option) || !letters[option]) return live;
  return { ...live, answers: { ...live.answers, [live.ids[live.position]]: option } };
}
export function result(a: Attempt) {
  const missed = a.ids.filter(
    (id) => letters[a.answers[id] ?? -1] !== banks[a.course][id][a.form].answer,
  );
  const correct = a.ids.length - missed.length;
  return { missed, correct, score: Math.round((100 * correct) / a.ids.length) };
}
export function clockLabel(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return (
    String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  );
}
