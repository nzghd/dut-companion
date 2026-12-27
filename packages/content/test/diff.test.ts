import assert from 'node:assert/strict';
import test from 'node:test';
import { diffById } from '../src/changes';
import { loadSeed } from '../src';

test('A12 · 审核工具列出新增、调期前后和撤下的 ID，不变更旧包', () => {
  const old = loadSeed().deadlines;
  const first = old[0];
  const after = [
    { ...first, deadlineDate: '2027-01-03' },
    { ...first, id: 'separate-test-id' },
  ];
  const diff = diffById(old, after, (a, b) => a.deadlineDate !== b.deadlineDate);
  assert.deepEqual(diff.removed, [old[1]]);
  assert.deepEqual(diff.added, [after[1]]);
  assert.deepEqual(diff.changed, [{ before: first, after: after[0] }]);
  assert.equal(old[0].deadlineDate, '2026-12-31');
  assert.deepEqual(
    diffById(old, old, () => false),
    { added: [], removed: [], changed: [] },
  );
});
