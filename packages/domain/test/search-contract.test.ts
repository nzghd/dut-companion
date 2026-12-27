import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import raw from '../../content/dut-campus.seed.json';
import contract from './search-contract.json';
import { search, type Seed } from '../src';
import { makeBenchmarkSeed } from './fixtures';

const seed = raw as Seed;
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const content = readFileSync('packages/content/dut-campus.seed.json', 'utf8').replace(/\r\n/g, '\n');

// The frozen outputs are a black-box contract for this particular edition of the catalogue.
test('A02 · 同一内容包的 267 组查询保持结果类型、顺序、编号与完整说明', (t) => {
  if (digest(content) !== contract.seedSha256) {
    return t.skip('已更换内容包，旧版预期仅适用于随附版本。');
  }
  assert.equal(contract.responses.length, 267);
  assert.equal(new Set(contract.responses.map((row) => row[0])).size, 267);
  for (const [query, expected] of contract.responses) {
    const values = search(seed, query).map((h) => [h.type, h.id, h.reason ?? null]);
    assert.equal(digest(JSON.stringify(values)), expected, query);
  }
});

test('A02 · 1000 条目录上 120 次检索与独立保存的首条结果一致', (t) => {
  if (digest(content) !== contract.seedSha256) return t.skip('内容版本变更，需重新审核样本。');
  const large = makeBenchmarkSeed(seed);
  assert.equal(contract.first.length, 120);
  for (const [query, id] of contract.first) assert.equal(search(large, query)[0]?.id, id, query);
});

test('A02 · 复用索引不共享返回对象，缩写不会凭单个英文字母匹配无关学校内容', () => {
  const seen = search(seed, 'i大工');
  assert.deepEqual(
    seen.map((h) => h.id),
    ['idut', 'start'],
  );
  seen[0].title = '修改返回对象';
  assert.equal(search(seed, 'i大工')[0].title, 'i大工官方介绍');
  assert.ok(search(seed, '美赛 报名')[0].id === 'mcm27');
  assert.equal(search(seed, '比赛')[0].id, 'contest');
});
