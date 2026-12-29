import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Seed } from '@dut/domain';
import source from '../../../packages/content/dut-campus.seed.json';
import { initialSnapshot, planRepository } from '../src/data/repository';
import { resumeStep, stepPlan, introGuides } from '../src/guideProgress';

const seed = source as Seed;
const guide = seed.guides.find((g) => g.id === 'recommend')!;
const [first, second, third] = guide.steps;

test('继续指南跳过已完成的旧光标，保留手选未完成步骤及全部完成后的复核位置', () => {
  const progress = (steps: string[], cursor?: string) =>
    resumeStep(guide, { steps, cursors: cursor ? { recommend: cursor } : {} }).id;
  assert.equal(progress([]), first.id);
  assert.equal(progress([first.id], first.id), second.id);
  assert.equal(progress([first.id], third.id), third.id);
  assert.equal(progress([first.id, second.id], 'retired'), third.id);
  assert.equal(progress([first.id, second.id, third.id], second.id), second.id);
});

test('有入学年级的老生首次进入时，优先展示符合阶段的成长指南', () => {
  const ids = (cohort: number | null, date = '2026-12-28') =>
    introGuides(seed, cohort, date).map((g) => g.id);
  assert.deepEqual(ids(2024), ['recommend', 'papers']);
  assert.deepEqual(ids(2025), ['study', 'contest']);
  assert.deepEqual(ids(2026), []);
  assert.deepEqual(ids(null), []);
  assert.deepEqual(ids(2023), ['exam', 'papers']);
  assert.deepEqual(ids(2025, '2026-08-30'), []);
  assert.deepEqual(ids(2025, '2026-08-31'), ['study', 'contest']);
  assert.deepEqual(ids(2024, '2027-01-01'), ids(2024));
});

test('自查不影响计划与提醒，单独确认时只完成同来源、同步骤计划，撤销自查不重启提醒', async () => {
  const now = Date.parse('2026-12-28T07:30:00+08:00');
  const queue = new Map<string, number>();
  let data = initialSnapshot();
  const repo = planRepository(
    {
      load: () => data,
      commit: (_, v) => {
        data = v;
      },
    },
    { now: () => now },
    {
      permission: async () => 'granted',
      pending: async () => new Map(queue),
      schedule: async (id, at) => {
        queue.set(id, at);
      },
      cancel: async (id) => {
        queue.delete(id);
      },
    },
  );
  const identity = { guideId: guide.id, stepId: first.id };
  const item = {
    origin: 'guide:recommend',
    actionId: 'step-' + first.id,
    sourceId: first.sourceIds[0],
    title: '改过的计划名',
    remindAt: now + 300000,
  };
  await repo.dispatch({ type: 'add', task: item });
  await repo.dispatch({ type: 'add', task: { ...item, sourceId: 'other', origin: 'guide:other' } });
  const checked = await repo.dispatch({ type: 'step', ...identity, done: true });
  assert.equal(queue.size, 2);
  assert.equal(resumeStep(guide, checked).id, second.id);
  const plan = stepPlan(checked.tasks, guide.id, first.id)!;
  assert(!plan.done && queue.has(plan.id));
  assert.equal(stepPlan(checked.tasks, guide.id, second.id), undefined);
  const saved = await repo.dispatch({ type: 'done', id: plan.id, done: true });
  assert(stepPlan(saved.tasks, guide.id, first.id)?.done);
  assert(!queue.has(plan.id));
  assert(queue.has(saved.tasks[0].id));
  const undone = await repo.dispatch({ type: 'step', ...identity, done: false });
  assert.equal(resumeStep(guide, undone).id, first.id);
  assert(stepPlan(undone.tasks, guide.id, first.id)?.done);
  assert.equal(queue.size, 1);
});
