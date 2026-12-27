import test from 'node:test';
import assert from 'node:assert/strict';
import { diffById } from '../src/changes';

test('内容比较只对共同 ID 调用编辑规则，保留顺序并报告重复标识', () => {
  const a = Object.freeze([{ id: 'b' }, { id: 'x' }, { id: 'a' }, { id: '__proto__' }]);
  const b = Object.freeze([{ id: 'a' }, { id: 'y' }, { id: 'b' }, { id: 'z' }]);
  const visited: string[] = [];
  const report = diffById(a, b, (left, right) => {
    assert.equal(left.id, right.id);
    visited.push(right.id);
    return true;
  });
  assert.deepEqual(visited, ['a', 'b']);
  assert.deepEqual(report.added, [b[1], b[3]]);
  assert.deepEqual(report.removed, [a[1], a[3]]);
  assert.deepEqual(
    report.changed.map((e) => e.before),
    [a[2], a[0]],
  );
  assert.throws(() => diffById(a, [...b, b[0]], () => false), /重复/);
  assert.throws(() => diffById([...a, a[2]], b, () => false), /重复/);
});
