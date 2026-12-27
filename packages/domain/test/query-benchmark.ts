// This test-only script measures local query and highlighting separately.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus, release } from 'node:os';
import raw from '../../content/dut-campus.seed.json';
import { highlightRanges, search, type Seed } from '../src';
import { benchmarkQueries, makeBenchmarkSeed, visibleResultLimit, warmupQueries } from './fixtures';

const output = 'docs/evidence/domain-search-m4.json';
const baselinePath = 'docs/evidence/domain-search-pc.json';
const prior = JSON.parse(readFileSync(baselinePath, 'utf8'));
const seed = makeBenchmarkSeed(raw as Seed);
const measuredAt = new Date().toISOString();
function measure(query: string) {
  const start = process.hrtime.bigint();
  const hits = search(seed, query);
  const visible = hits.slice(0, visibleResultLimit);
  const afterSearch = process.hrtime.bigint();
  let ranges = 0;
  for (const row of visible) {
    ranges += highlightRanges(row.title, query).length;
    if (row.reason) ranges += highlightRanges(row.reason, query).length;
  }
  const end = process.hrtime.bigint();
  return {
    query,
    elapsedNs: Number(afterSearch - start),
    highlightNs: Number(end - afterSearch),
    combinedNs: Number(end - start),
    matches: hits.length,
    visible: visible.length,
    ranges,
    firstId: visible[0]?.id,
    firstTitle: visible[0]?.title,
  };
}

const warmup = warmupQueries.map(measure);
const cases = benchmarkQueries.map(measure);
const expanded = [
  'MCM报名',
  '线代消元法',
  '美赛盘锦',
  '计网域名解析',
  'ＯＳ进程',
  'i大工查分',
  '操系',
  'MATLAB校园网',
  '保研年级',
  '域名解析计网',
].map(measure);
assert.equal(seed.sources.length + seed.guides.length + seed.courses.length, 1000);
assert.equal(cases.length, 100);
for (const [name, rows] of [
  ['warmup', warmup],
  ['cases', cases],
] as const) {
  rows.forEach((row, i) => {
    const old = prior[name][i];
    assert.equal(row.query, old.query);
    assert.equal(row.firstId, old.firstId);
    assert.equal(row.firstTitle, old.firstTitle);
  });
}
const summary = (key: 'elapsedNs' | 'highlightNs' | 'combinedNs') => {
  const sorted = cases.map((row) => row[key]).sort((a, b) => a - b);
  return {
    medianMs: (sorted[49] + sorted[50]) / 2e6,
    p95Ms: sorted[94] / 1e6,
    maximumMs: sorted[99] / 1e6,
  };
};
const sourceFiles = ['catalog.ts', 'terms.ts', 'mark.ts'];
const metadata = {
  scope:
    '仅 PC Node。纯查询切片与前十项标题及命中理由的高亮单独计时，不含设备输入、防抖、界面渲染、冷启。',
  command: 'node --import tsx packages/domain/test/query-benchmark.ts',
  percentile: '100 条计时按升序排列取第 95 项。预热和 10 条新能力示例另列。',
  measuredAt,
  node: process.version,
  os: `${process.platform} ${release()} ${process.arch}`,
  cpu: cpus()[0]?.model,
  version: seed.asOf,
  indexEntries: 1000,
  visibleResultLimit,
  sourceSha256: Object.fromEntries(
    sourceFiles.map((name) => [
      name,
      createHash('sha256')
        .update(readFileSync('packages/domain/src/' + name))
        .digest('hex'),
    ]),
  ),
  baselinePath,
  baselineHash: prior.metadata.searchSha256,
  matchedPriorFirstTitles: 120,
};
const result = {
  metadata,
  summary: {
    query: summary('elapsedNs'),
    highlight: summary('highlightNs'),
    combined: summary('combinedNs'),
  },
  warmup,
  cases,
  expanded,
};
writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log({ output, ...result.summary, baselineFirstTitles: metadata.matchedPriorFirstTitles });
