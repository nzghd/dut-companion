import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSeed } from '@dut/content';
import {
  calendarDateValue,
  calendarTimeValue,
  monthCells,
  parseReminder,
  reminderFields,
  shiftMonth,
} from '../src/schedule';
import { browserLauncher } from '../src/platform/policy';
import { repository } from '../src/platform/versions';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { cardIds, hasCard, getCard, original, fileSize } from '../src/materials/model';
import { planRepository, initialSnapshot } from '../src/data/repository';

test('A07 日历按周一分行，月末、闰年、年份进退正确', () => {
  const days = monthCells('2026-12-27');
  assert.equal(days.length, 35);
  assert.equal(days[0], null);
  assert.equal(days.indexOf('2026-12-27'), 27);
  assert.equal(days.filter(Boolean).length, 31);
  assert.equal(monthCells('2028-02-01').filter(Boolean).length, 29);
  assert.equal(shiftMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftMonth('2027-01-31', -1), '2026-12-01');
});
test('A09 四套自制 PDF 与随包字节一致，均可打开一页，外部条目没有文件', async () => {
  assert.equal(cardIds.length, 4);
  for (const course of loadSeed().courses) {
    const id = course.id;
    assert.ok(hasCard(id));
    assert.ok(getCard(id)?.check);
    assert.ok(getCard(id)?.question);
    const bytes = readFileSync('apps/mobile/assets/cards/' + id + '.pdf');
    assert.equal(bytes.length, fileSize(id));
    assert.equal(bytes.toString('base64'), original(id));
    assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  }
  for (const s of loadSeed().sources) assert.equal(hasCard(s.id), false);
  assert.equal(hasCard('__proto__'), false);
});
test('A10 自选提醒与官方自然日分离，跨年和无效日期', () => {
  assert.equal(parseReminder('2026-12-31', ''), null);
  assert.equal(parseReminder('2026-02-29', '08:35'), null);
  assert.equal(parseReminder('2026-12-31', '24:00'), null);
  assert.equal(parseReminder('2026-12-31', '1:00'), null);
  const ms = Date.UTC(2026, 11, 31, 16, 20);
  assert.equal(parseReminder('2027-01-01', '00:20'), ms);
  assert.deepEqual(reminderFields(ms), { day: '2027-01-01', time: '00:20' });
  assert.equal(calendarDateValue('20261231'), '2026-12-31');
  assert.equal(calendarTimeValue('0325'), '03:25');
});
test('A11 严格选择入口，未审主机、用户信息、非常规端口与脚本在调用前被拦截', async () => {
  const seed = loadSeed();
  const calls: string[] = [];
  const browse = browserLauncher({
    async panel() {
      calls.push('panel');
    },
    async external() {
      calls.push('external');
    },
    async online() {
      return true;
    },
    async copy() {
      calls.push('copy');
    },
  });
  const source = (id: string) => seed.sources.find((s) => s.id === id)!;
  for (const id of ['portal', 'webvpn', 'calendar']) await browse.open(source(id));
  await browse.open(source('library'), true);
  assert.deepEqual(calls, ['external', 'external', 'panel', 'external']);
  for (const url of [
    'https://portal.dlut.edu.cn.example.org/',
    'https://u:p@portal.dlut.edu.cn/',
    'https://www.dlut.edu.cn:8443/',
    'javascript:void(0)',
  ]) {
    const entry = { ...source('portal'), url };
    assert.match(await browse.open(entry, true), /拦截/);
    assert.match(await browse.copyLink(entry), /拦截/);
  }
  assert.equal(calls.length, 4);
});
test('A12 内容版本切换与回退走应用真实入口，个人安排不随内容日期静默变化', async () => {
  let value: string | null = null;
  const repo = repository({
    read: () => value,
    write: (v) => {
      value = v;
    },
  });
  let record = initialSnapshot();
  const plan = planRepository({
    load: () => record,
    commit: (_, v) => {
      record = v;
    },
  });
  const old = repo.load().seed;
  const original = old.deadlines[0];
  await plan.dispatch({
    type: 'add',
    task: {
      title: original.title,
      date: original.deadlineDate,
      sourceId: original.sourceId,
      actionId: original.id,
      sourceDate: original.deadlineDate,
    },
  });
  const next = structuredClone(old);
  next.asOf = '2026-12-28';
  next.deadlines[0].deadlineDate = '2027-01-06';
  assert.equal(repo.load(next).fallback, false);
  const snapshot = value;
  assert.equal(repo.load({ ...next, schemaVersion: 2 }).fallback, true);
  assert.equal(value, snapshot);
  const damaged = structuredClone(next);
  damaged.deadlines[0].sourceId = 'gone';
  assert.equal(repo.load(damaged).seed.asOf, next.asOf);
  assert.equal(value, snapshot);
  assert.equal(plan.read().tasks[0].date, '2026-12-31');
  const accepted = await plan.dispatch({
    type: 'acceptDate',
    id: plan.read().tasks[0].id,
    date: next.deadlines[0].deadlineDate,
  });
  assert.equal(accepted.tasks[0].date, '2027-01-06');
  assert.equal(accepted.tasks[0].originalSourceDate, '2026-12-31');
  assert.equal(repo.load(old).seed.asOf, old.asOf);
  assert.equal(plan.read().tasks[0].date, '2027-01-06');
});
