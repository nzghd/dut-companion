import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSeed, validateSeed } from '../src';
import { deadlineFor, deadlinesFor, nextAction } from '@dut/domain';

test('A12 · 指南的个人步骤不能与通知的截止事项同键', () => {
  const seed = loadSeed();
  seed.deadlines[0].id = 'step-contest-2';
  assert.throws(() => validateSeed(seed), /step- 前缀保留/);
});

test('A05/A12 · 同一来源不同截止日，按选中日、最近未到期、未加入和归档分别取真实事项', () => {
  const seed = loadSeed();
  const [first, second] = seed.deadlines;
  const user = { campus: 'lingshui', faculty: null, cohort: null } as const;
  const source = first.sourceId;
  first.deadlineDate = '2027-01-02';
  assert.deepEqual(deadlinesFor(seed, source), [second, first]);
  assert.equal(deadlineFor(seed, source, '2027-01-01', '2026-12-31'), second);
  assert.equal(deadlineFor(seed, source, '2026-12-27', '2027-01-01'), undefined);
  assert.equal(deadlineFor(seed, source, '2026-12-31'), second);
  assert.equal(deadlineFor(seed, source, '2027-01-01'), first);
  assert.equal(deadlineFor(seed, source, '2027-01-03'), first);
  assert.equal(nextAction(seed, user, '2026-12-31', []), second);
  assert.equal(
    nextAction(seed, user, '2026-12-31', [{ sourceId: source, actionId: second.id }]),
    first,
  );
  assert.equal(nextAction(seed, user, '2027-01-03', []), undefined);
  assert.equal(nextAction(seed, { ...user, campus: 'kaifaqu' }, '2026-12-27', []), undefined);
  assert.equal(nextAction(seed, { ...user, campus: 'unknown' }, '2026-12-27', []), undefined);
});
