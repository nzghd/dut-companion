import assert from 'node:assert/strict';
import test from 'node:test';
import { type Seed, search } from '@dut/domain';
import { ContentError, loadSeed, resolveContent, validateSeed } from '../src';
import { readAndCheck } from '../scripts/report';

function invalid(edit: (s: Seed) => void, expected: string) {
  const seed = loadSeed();
  edit(seed);
  assert.throws(
    () => validateSeed(seed),
    (error: unknown) => {
      assert.ok(error instanceof ContentError);
      assert.ok(error.message.includes(expected), `应报告 ${expected}，实际为 ${error.message}`);
      return true;
    },
  );
}

test('A12 · 原始对象与校验结果隔离，离线换版后检索更新，坏包和未知版本回退', () => {
  const original = loadSeed();
  const previous = JSON.parse(JSON.stringify(original));
  const candidate = loadSeed();
  candidate.asOf = '2026-12-28';
  candidate.sources[0].keywords.push('仅在升级测试中可搜到');
  candidate.deadlines[0].deadlineDate = '2027-01-02';
  const update = resolveContent(candidate, previous);
  assert.equal(update.fallback, false);
  assert.equal(update.seed.asOf, '2026-12-28');
  assert.equal(search(update.seed, '仅在升级测试中可搜到')[0].id, 'welcome');
  assert.deepEqual(search(previous, '仅在升级测试中可搜到'), []);
  assert.equal(update.seed.deadlines[0].deadlineDate, '2027-01-02');
  assert.equal(previous.deadlines[0].deadlineDate, '2026-12-31');

  candidate.sources[0].title = '';
  assert.ok(update.seed.sources[0].title);
  for (const bad of [candidate, { ...update.seed, schemaVersion: 99 }, null, 'invalid']) {
    const rollback = resolveContent(bad, JSON.parse(JSON.stringify(update.seed)));
    assert.equal(rollback.fallback, true);
    assert.deepEqual(rollback.seed, update.seed);
    assert.match(rollback.warning!, /继续使用 2026-12-28/);
  }
  assert.deepEqual(original, previous);
  assert.deepEqual(resolveContent(original, update.seed).seed, original);
});

test('A12 · 无有效缓存时提示恢复，修复后可重新读取；未知字段报告准确路径', () => {
  assert.throws(() => resolveContent({ schemaVersion: 2 }), /重试或恢复[\s\S]*schemaVersion/);
  assert.throws(() => resolveContent(null, {}), ContentError);
  assert.equal(resolveContent(loadSeed(), null).fallback, false);
  assert.throws(() => readAndCheck('packages/content/SOURCES.md'), /JSON 语法不正确/);
  invalid((s) => Object.assign(s.sources[0], { strayField: true }), '[welcome] sources[0].strayField');
  invalid((s) => Object.assign(s.sources[0], { checkedAt: 2026 }), '[welcome] sources[0].checkedAt');
});

test('A12 · 撤下原文时先清理引用，更新后旧包仍可读取', () => {
  const old = loadSeed();
  const next = loadSeed();
  next.asOf = '2026-12-28';
  next.sources = next.sources.filter((s) => s.id !== 'mcm27');
  const failed = resolveContent(next, old);
  assert.equal(failed.fallback, true);
  assert.deepEqual(failed.seed, old);
  next.deadlines = next.deadlines.filter((d) => d.sourceId !== 'mcm27');
  for (const g of next.guides) {
    for (const step of g.steps) step.sourceIds = step.sourceIds.filter((id) => id !== 'mcm27');
  }
  const removed = resolveContent(next, old);
  assert.equal(removed.fallback, false);
  assert.ok(!search(removed.seed, '美赛').some((h) => h.id === 'mcm27'));
  assert.ok(search(old, '美赛').some((h) => h.id === 'mcm27'));
  assert.equal(old.deadlines.length, 2);
});

test('A12 · 跨类别唯一 ID、目录和引用校验均定位到原条目', () => {
  invalid((s) => {
    s.guides[0].steps[1].id = 'welcome';
  }, '[welcome] guides[0].steps[1].id');
  invalid((s) => {
    s.sources[0].id = 'portal';
  }, '[portal] sources[4].id');
  invalid((s) => {
    s.courses[0].sourceFolders[0].sourceId = 'missing';
  }, '[linear] courses[0].sourceFolders[0].sourceId');
  invalid((s) => {
    s.guides[0].steps[1].sourceIds[0] = 'missing';
  }, '[start-2] guides[0].steps[1].sourceIds[0]');
  invalid((s) => {
    s.deadlines[0].sourceId = 'missing';
  }, '[mcm27-register] deadlines[0].sourceId');
  invalid((s) => {
    s.calendar.sourceId = 'missing';
  }, 'calendar.sourceId');
  invalid((s) => {
    s.courses[1].sourceFolders[0].folder = '..\\unknown';
  }, '[os] courses[1].sourceFolders[0].folder');
  invalid((s) => {
    s.courses[2].sourceFolders.push(s.courses[2].sourceFolders[0]);
  }, '[net] courses[2].sourceFolders[2].folder');
});

test('A11、A12 · 引用地址独立校验，受限原文、日期、校区字段的错误都不写入内容包', () => {
  invalid((s) => {
    delete s.sources[4].referenceUrl;
  }, '[portal] sources[4].referenceUrl');
  invalid((s) => {
    s.sources[5].referenceUrl = 'https://man.naosi.org/';
  }, '[webvpn] sources[5].referenceUrl');
  invalid((s) => {
    s.sources[5].url = 'https://other.test/';
  }, '[webvpn] sources[5].url');
  invalid((s) => {
    s.sources[1].publishedOn = '2026-12-28';
  }, '[arrival26] sources[1].publishedOn');
  invalid((s) => {
    s.sources[1].checkedAt = '2026-02-30';
  }, '[arrival26] sources[1].checkedAt');
  invalid((s) => {
    s.deadlines[0].deadlineDate = '2026-11-30';
  }, '[mcm27-register] deadlines[0].deadlineDate');
  invalid(
    (s) => Object.assign(s.sources[1], { campuses: ['unknown'] }),
    '[arrival26] sources[1].campuses[0]',
  );
  invalid((s) => {
    s.sources[1].separateNotice = ['lingshui'];
  }, '[arrival26] sources[1].separateNotice');
});

test('A07、A08、A12 · 非周一起始、区间重叠、错误学年及不合法节次均拒绝', () => {
  invalid((s) => {
    s.calendar.windows[0].week1Monday = '2026-09-01';
  }, '[calendar] calendar.windows[0].week1Monday');
  invalid((s) => {
    s.calendar.windows[1].week1Monday = '2027-01-11';
  }, '校历日期区间重叠');
  invalid((s) => {
    s.calendar.breaks[0].through = '2027-02-22';
  }, '校历日期区间重叠');
  invalid((s) => {
    s.calendar.windows[0].through = '2026-08-30';
  }, '区间终点早于起点');
  invalid((s) => {
    s.calendar.academicYear = '2026-2028';
  }, 'calendar.academicYear');
  invalid((s) => {
    s.calendar.period7Example.lingshui = ['16:20', '15:35'];
  }, 'calendar.period7Example.lingshui');
  invalid((s) => {
    s.calendar.period7Example.panjin = ['25:10', '26:45'];
  }, 'calendar.period7Example.panjin[0]');
});
