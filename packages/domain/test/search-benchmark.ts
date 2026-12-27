// Standalone PC diagnostic. Keep measurement, file access and fixtures outside the app.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus, release } from 'node:os';
import raw from '../../content/dut-campus.seed.json';
import { search, type Seed } from '../src';
import {
  benchmarkCases,
  benchmarkQueries,
  makeBenchmarkSeed,
  visibleResultLimit,
  warmupQueries,
} from './fixtures';

const seed = makeBenchmarkSeed(raw as Seed);
const measuredAt = new Date().toISOString();
function measure(query: string) {
  const start = process.hrtime.bigint();
  const hits = search(seed, query);
  const visible = hits.slice(0, visibleResultLimit);
  const elapsedNs = Number(process.hrtime.bigint() - start);
  return {
    query,
    elapsedNs,
    matches: hits.length,
    visible: visible.length,
    firstId: visible[0]?.id,
    firstTitle: visible[0]?.title,
  };
}

const warmup = warmupQueries.map(measure);
const cases = benchmarkQueries.map(measure);
const expected = benchmarkCases(raw as Seed);
assert.equal(cases.length, 100);
assert.deepEqual(
  cases.map((row) => row.firstTitle),
  expected.cases.map((row) => row.firstTitle),
);
const sorted = cases.map((row) => row.elapsedNs).sort((a, b) => a - b);
const summary = {
  medianMs: (sorted[49] + sorted[50]) / 2e6,
  p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1] / 1e6,
  maximumMs: sorted.at(-1)! / 1e6,
};
const output = 'docs/evidence/domain-search-run.json';
const hash = (input: string | Buffer) => createHash('sha256').update(input).digest('hex');
const metadata = {
  scope:
    'PC Node 纯查询与首 10 项切片。未计入设备输入、防抖、UI 渲染、系统调度与进程启动，不能判定 A15 移动端指标。',
  command: 'node --import tsx packages/domain/test/search-benchmark.ts',
  percentile: '100 次升序排列的第 95 个观测值。预热结果单列。',
  measuredAt,
  node: process.version,
  v8: process.versions.v8,
  os: `${process.platform} ${release()} ${process.arch}`,
  cpu: cpus()[0]?.model ?? 'unknown',
  version: seed.asOf,
  indexEntries: seed.sources.length + seed.courses.length + seed.guides.length,
  visibleResultLimit,
  searchSha256: hash(readFileSync('packages/domain/src/catalog.ts')),
  fixtureSha256: hash(JSON.stringify(expected)),
};
writeFileSync(output, JSON.stringify({ metadata, summary, warmup, cases }, null, 2) + '\n');
console.log({
  output,
  indexEntries: metadata.indexEntries,
  warmup: warmup.length,
  measured: cases.length,
  ...summary,
});
