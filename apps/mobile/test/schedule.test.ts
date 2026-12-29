import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialSnapshot, planRepository } from '../src/data/repository';
import { homePlans, pendingDays, plansOn, taskDay, parseReminder } from '../src/schedule';

const day = '2026-12-28';
const clock = { now: () => parseReminder(day, '07:30')! };
function store() {
  let data = initialSnapshot();
  return planRepository(
    {
      load: () => data,
      commit: (_, next) => {
        data = next;
      },
    },
    clock,
  );
}
function permutations(items: string[]): string[][] {
  if (!items.length) return [[]];
  return items.flatMap((t) => permutations(items.filter((other) => other !== t)).map((p) => [t, ...p]));
}

test('首页和日历按时间排列同日的五项待办，穷举 120 种实际录入顺序', async () => {
  const hours = ['08:00', '10:00', '14:00', '17:00', '22:00'];
  const orders = permutations(hours);
  assert.equal(orders.length, 120);
  for (const order of orders) {
    const repo = store();
    for (const title of order) {
      await repo.dispatch({
        type: 'add',
        task: { title, date: day, remindAt: parseReminder(day, title) },
      });
    }
    const { tasks } = repo.read();
    const stored = tasks.slice();
    assert.deepEqual(
      homePlans(tasks, day)
        .next.slice(0, 4)
        .map((t) => t.title),
      hours.slice(0, 4),
    );
    assert.deepEqual(
      plansOn(tasks, day).map((t) => t.title),
      hours,
    );
    assert.deepEqual(tasks, stored);
  }
});

test('只填提醒也进入首页、周视图、月标记和单日，按北京时间跨天，保持个人日期为空', async () => {
  const repo = store();
  const tomorrow = '2026-12-29';
  for (const [title, remindAt] of [
    ['取外卖', clock.now() + 300000],
    ['过零点', Date.parse('2026-12-28T16:05:00Z')],
    ['以后再说', null],
  ] as const) {
    await repo.dispatch({ type: 'add', task: { title, remindAt } });
  }
  const { tasks } = repo.read();
  const { pending, next } = homePlans(tasks, day);
  assert.equal(pending, 1);
  assert.deepEqual(
    next.map((t) => t.title),
    ['取外卖', '过零点'],
  );
  assert.deepEqual([...pendingDays(tasks)].sort(), [day, tomorrow]);
  assert.deepEqual(plansOn(tasks, day), [next[0]]);
  assert.deepEqual(plansOn(tasks, tomorrow), [next[1]]);
  assert.equal(next[0].reminderStatus, 'unavailable');
  assert(tasks.every((t) => t.date === null));
  assert.equal(taskDay(plansOn(tasks).at(-1)!), null);
  const finished = await repo.dispatch({ type: 'done', id: next[0].id, done: true });
  assert(!pendingDays(finished.tasks).has(day));
  assert.equal(homePlans(finished.tasks, day).next.length, 1);
  assert(plansOn(finished.tasks, day)[0].done);
  const edit = await repo.dispatch({
    type: 'edit',
    id: next[1].id,
    title: next[1].title,
    date: null,
    remindAt: null,
  });
  assert.equal(plansOn(edit.tasks, tomorrow).length, 0);
  assert.equal(homePlans(edit.tasks, day).pending, 2);
});

test('显式个人日期优先，提前提醒不挪走计划，同日定时优先且无重复，已完成置后', async () => {
  const repo = store();
  const date = '2026-12-29';
  await repo.dispatch({
    type: 'add',
    task: { title: '同日定时', date, remindAt: parseReminder(date, '17:00') },
  });
  await repo.dispatch({
    type: 'add',
    task: {
      title: '不同日提醒',
      date,
      remindAt: parseReminder(day, '09:00'),
      sourceDate: '2026-12-31',
    },
  });
  await repo.dispatch({ type: 'add', task: { title: '不设时间', date } });
  const { tasks } = repo.read();
  assert.equal(plansOn(tasks, day).length, 0);
  assert.equal(plansOn(tasks, date).length, 3);
  assert.equal(homePlans(tasks, day).next[0].title, '同日定时');
  assert.equal(tasks[1].sourceDate, '2026-12-31');
  const saved = await repo.dispatch({ type: 'done', id: tasks[2].id, done: true });
  assert.equal(plansOn(saved.tasks, date).at(-1)?.title, '同日定时');
  assert.deepEqual(homePlans(tasks, '2026-12-30'), { pending: 3, next: [] });
});
