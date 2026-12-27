// Run with node --import tsx scripts/content-rehearsal.cjs.
// Deliberate faults are applied to copies only. Use the same repository as the app with an in-memory cache.
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadSeed, validateSeed, ContentError } = require('../packages/content/src/index.ts');
const { repository } = require('../apps/mobile/src/platform/versions.ts');
const { search } = require('../packages/domain/src/index.ts');
const original = 'packages/content/dut-campus.seed.json';
const hash = (b) => createHash('sha256').update(b).digest('hex');
const fileHash = hash(fs.readFileSync(original));
const seed = loadSeed();
let data = null;
const writes = [];
const repo = repository({
  read: () => data,
  write: (body) => {
    data = body;
    writes.push({ version: JSON.parse(body).asOf, hash: hash(body) });
  },
});
assert.throws(() => repo.load({ schemaVersion: 99 }), ContentError);
assert.equal(writes.length, 0);
assert.deepEqual(repo.load().seed, seed);
assert.equal(repo.load().fallback, false);
assert.equal(writes.length, 1);
const good = structuredClone(seed);
good.asOf = '2026-12-28';
good.deadlines[0].deadlineDate = '2027-01-02';
const marker = '离线升级演练词';
good.sources[0].keywords.push(marker);
assert.deepEqual(search(seed, marker), []);
const accepted = repo.load(good);
assert.equal(accepted.fallback, false);
assert.equal(search(accepted.seed, marker)[0].id, good.sources[0].id);
assert.equal(writes.length, 2);
const expected = hash(data);
const faults = [
  ['未知版本', (s) => (s.schemaVersion = 99), 'schemaVersion'],
  ['来源 ID 重复', (s) => (s.sources[1].id = s.sources[0].id), 'sources[1].id'],
  [
    '指南步骤缺引用',
    (s) => (s.guides[0].steps[1].sourceIds[0] = 'missing'),
    'guides[0].steps[1].sourceIds[0]',
  ],
  ['截止事项缺引用', (s) => (s.deadlines[0].sourceId = 'missing'), 'deadlines[0].sourceId'],
  ['日期无效', (s) => (s.sources[1].checkedAt = '2026-02-30'), 'sources[1].checkedAt'],
  ['未核准的主机', (s) => (s.sources[5].url = 'https://other.test/'), 'sources[5].url'],
  ['学期范围重叠', (s) => (s.calendar.windows[1].week1Monday = '2027-01-11'), '校历日期区间重叠'],
  [
    '课程目录错误',
    (s) => (s.courses[1].sourceFolders[0].folder = '../unknown'),
    'courses[1].sourceFolders[0].folder',
  ],
  [
    '通知已撤下但没有清理引用',
    (s) => (s.sources = s.sources.filter((x) => x.id !== 'mcm27')),
    'deadlines[0].sourceId',
  ],
];
const observations = [];
for (const [name, mutate, match] of faults) {
  const broken = structuredClone(accepted.seed);
  mutate(broken);
  let diagnostics;
  assert.throws(
    () => validateSeed(broken),
    (err) => {
      assert(err instanceof ContentError);
      diagnostics = err.issues;
      assert(err.message.includes(match), name + ' ' + err.message);
      return true;
    },
  );
  const fallback = repo.load(broken);
  assert.equal(fallback.fallback, true);
  assert.deepEqual(fallback.seed, accepted.seed);
  assert.equal(writes.length, 2);
  assert.equal(hash(data), expected);
  observations.push({
    name,
    diagnostics,
    kept: fallback.seed.asOf,
    warning: fallback.warning,
    cacheUnchanged: true,
  });
}
const removed = structuredClone(good);
removed.asOf = '2026-12-29';
removed.sources = removed.sources.filter((s) => s.id !== 'mcm27');
removed.deadlines = removed.deadlines.filter((d) => d.sourceId !== 'mcm27');
for (const g of removed.guides)
  for (const step of g.steps) step.sourceIds = step.sourceIds.filter((k) => k !== 'mcm27');
const withdrawn = repo.load(removed);
assert.equal(withdrawn.fallback, false);
assert(!search(withdrawn.seed, '美赛').some((x) => x.id === 'mcm27'));
assert.equal(writes.length, 3);
assert.deepEqual(repo.load().seed, seed);
assert.equal(writes[0].hash, writes[3].hash);
assert.equal(hash(fs.readFileSync(original)), fileHash);
const report = {
  note: '仅在内存修改副本并调用应用内容仓库，演练日期不属于校方数据。没有访问或改写个人数据库。',
  seedSha256: fileHash,
  firstInvalidRecovered: true,
  upgradedIndexHit: good.sources[0].id,
  simulatedDeadline: [seed.deadlines[0].deadlineDate, good.deadlines[0].deadlineDate],
  observations,
  validWrites: writes,
  withdrawnNoticeNotSearchable: true,
  rolledBackToOriginal: true,
};
const file = 'docs/evidence/M4/content-recovery.json';
fs.mkdirSync('docs/evidence/M4', { recursive: true });
const output = JSON.stringify(report, null, 2) + '\n';
if (process.argv.includes('--check')) assert.equal(output, fs.readFileSync(file, 'utf8'));
else fs.writeFileSync(file, output);
console.log(
  'A12: first error, recovery, update, ' +
    observations.length +
    ' rejected packages, withdrawal and verified rollback.',
);
