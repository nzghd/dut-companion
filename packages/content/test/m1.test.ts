import assert from 'node:assert/strict';
import test from 'node:test';
import { ContentError, loadSeed, validateSeed } from '../src';

test('M1 · 种子通过运行时校验，条数及来源角色完整', () => {
  const seed = loadSeed();
  assert.equal(seed.schemaVersion, 1);
  assert.equal(seed.sources.length, 23);
  assert.equal(seed.sources.filter((s) => s.kind === 'official').length, 20);
  assert.equal(seed.guides.length, 7);
  assert.equal(seed.guides.flatMap((g) => g.steps).length, 21);
  assert.equal(seed.courses.length, 4);
  assert.equal(seed.deadlines.length, 2);
  assert.equal(seed.calendar.windows.length, 3);
  assert.deepEqual(validateSeed(seed), seed);
});

test('M1 · 损坏条目报告稳定 ID 和嵌套路径，首次损坏给恢复说明', () => {
  const broken = loadSeed();
  broken.guides[0].steps[1].sourceIds[0] = 'missing';
  broken.courses[1].sourceFolders[0].folder = '../other';
  broken.deadlines[0].deadlineDate = '2026-02-29';
  broken.sources[1].url = 'https://not-approved.example/';
  assert.throws(
    () => validateSeed(broken),
    (error: unknown) => {
      assert.ok(error instanceof ContentError);
      assert.match(error.message, /重试或恢复/);
      assert.match(error.message, /\[start-2\] guides\[0\]\.steps\[1\]\.sourceIds\[0\]/);
      assert.match(error.message, /\[os\] courses\[1\]\.sourceFolders\[0\]\.folder/);
      assert.match(error.message, /\[mcm27-register\] deadlines\[0\]\.deadlineDate/);
      assert.match(error.message, /\[arrival26\] sources\[1\]\.url/);
      assert.doesNotMatch(error.message, /not-approved/);
      return true;
    },
  );
});
