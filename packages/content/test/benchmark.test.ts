import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSeed, validateSeed } from '../src';
import { benchmarkCases, makeBenchmarkSeed, visibleResultLimit } from '../../domain/test/fixtures';
import raw from '../dut-campus.seed.json';
import type { Seed } from '@dut/domain';

test('A15 测试夹具检查 · 1000 个可检索对象、20 条预热和 100 条不重复查询，首项可区分', () => {
  const original = loadSeed();
  const { seed, warmup, cases } = benchmarkCases(original);
  const validated = validateSeed(seed);
  assert.deepEqual(seed, makeBenchmarkSeed(raw as Seed));
  assert.deepEqual(original, loadSeed());
  assert.equal(validated.sources.length + validated.guides.length + validated.courses.length, 1000);
  assert.equal(visibleResultLimit, 10);
  assert.equal(warmup.length, 20);
  assert.equal(cases.length, 100);
  assert.equal(new Set(cases.map((entry) => entry.query)).size, 100);
  const all = [...warmup, ...cases];
  for (let i = 0; i < all.length; i++) {
    assert.ok(all[i].firstId && all[i].firstTitle);
    assert.notEqual(all[i].firstTitle, all[i - 1]?.firstTitle);
  }
});
