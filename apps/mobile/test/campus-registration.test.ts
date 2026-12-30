import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beijingDate, type Profile } from '@dut/domain';
import { exchange } from '@dut/content/src/notices/editions';
import { originFor } from '@dut/content/src/notices/affairs';
import snapshot from '@dut/content/src/notices/snapshot.json';
import {
  checkFeed,
  collect,
  defaults,
  filter,
  initialFilters,
  type Notice,
} from '@dut/content/src/notices/model';
import { calendarFile, important, planFor, watchSummary } from '@dut/content/src/notices/actions';
import {
  isRegistration,
  programmingStatus,
  registration,
  verifiedRegistration,
} from '@dut/content/src/notices/registration';
import seed from '../../../packages/content/dut-campus.seed.json';
import { programming, schoolResults } from '../src/competitions/school';
import { isReviewTask, reviewSource } from '../src/competitions/registration';
import { initialSnapshot, planRepository } from '../src/data/repository';
import type { TaskInput } from '../src/data/types';

const entries = collect(checkFeed(snapshot)).filter(isRegistration);
const notice = entries[0];
const profile: Profile = { campus: 'lingshui', faculty: null, cohort: 2024 };
const early = Date.parse('2027-01-05T04:00:00Z');
const noon = Date.parse('2027-01-08T04:00:00Z');
const plan = (now: number, row = notice) => planFor(row, beijingDate(now), now);
const soon = (now: number, row = notice) =>
  filter([row], { ...initialFilters(), mode: '快截止' }, defaults(), beijingDate(now), now);
const school = (now: number, p = profile, verified = true) =>
  schoolResults('程序设计校赛', { profile: p, now, status: '可加入计划', active: [], verified })
    .matches;

test('同一校赛只对应一条可核实原文，校方日期和个人复核日分别保留', () => {
  assert.equal(entries.length, 1);
  assert(verifiedRegistration(notice));
  assert.equal(programming.source.url, notice.refs[0].row.url);
  assert.equal(programming.source.id, reviewSource.sourceId);
  assert.equal(plan(early).origin, 'notice:' + notice.key);
  assert.equal(reviewSource.origin, plan(early).origin);
  assert.equal(reviewSource.sourceDate, '2027-01-08');
  assert.equal(plan(early).date, '2027-01-07');
  assert.equal(registration.deadline, noon);
  const ics = calendarFile(notice, plan(early).date, early).replace(/\r\n /g, '');
  assert(ics.includes('DTSTART;VALUE=DATE:20270107'));
  assert(ics.includes('URL:' + registration.url));
});

test('北京时间跨零点、正午前一毫秒、正午整和之后的列表、订阅、复核建议一致', () => {
  const midnight = Date.parse('2027-01-07T16:00:00Z');
  assert.equal(plan(midnight - 1).date, '2027-01-07');
  assert.equal(plan(midnight).date, '2027-01-08');
  const p = { ...defaults(), topics: [notice.topic] };
  for (const at of [noon - 1, noon, noon + 1, noon + 86400000]) {
    const active = at < noon;
    assert.equal(plan(at).date, active ? '2027-01-08' : '');
    assert.equal(soon(at).length, Number(active));
    assert.equal(school(at).length, Number(active));
    assert.equal(important(notice, beijingDate(at), at), active);
    assert.equal(watchSummary([notice], p, beijingDate(at), at).urgent, Number(active));
    assert.equal(programmingStatus(profile, at), active ? 'candidate' : 'closed');
  }
});

test('三个校区与年级边界只做初筛，资料不足或不符时不建议办理', () => {
  for (const campus of ['lingshui', 'kaifaqu', 'panjin'] as const) {
    for (const cohort of [2023, 2024, 2025, 2026, 2027, null]) {
      const p = { campus, cohort, faculty: null };
      const expected =
        cohort === null ? 'incomplete' : cohort < 2024 || cohort > 2026 ? 'outside' : 'candidate';
      assert.equal(programmingStatus(p, early), expected);
      assert.equal(school(early, p).length, Number(expected === 'candidate'));
    }
  }
  assert.equal(school(early, { ...profile, campus: 'unknown' }).length, 0);
  assert.equal(school(early, profile, false).length, 0);
  assert.equal(school(Date.parse('2026-12-10T11:00:00Z')).length, 0);
});

test('撤下、冲突或改期的通知不套用旧时刻，其他同名文章仍按自身日期处理', () => {
  const first = notice.refs[0];
  const changed = (row: Partial<typeof first.row>): Notice => ({
    ...notice,
    refs: [{ ...first, row: { ...first.row, ...row } }],
  });
  for (const row of [
    { ...notice, archived: true },
    { ...notice, multiple: true },
    { ...notice, due: '2027-01-10' },
    changed({ title: '报名更正' }),
    changed({ date: '2026-12-18' }),
    changed({ date: null }),
    changed({ due: undefined }),
    changed({ due: '2027-01-09' }),
  ]) {
    assert(!verifiedRegistration(row));
    assert.equal(plan(early, row).date, '');
    assert.deepEqual(soon(early, row), []);
  }
  assert(!verifiedRegistration(undefined));
  // 17247 is the independently reviewed MCM notice. A title collision on that URL must fail closed.
  assert.equal(
    plan(noon, changed({ url: 'https://chuangxin.dlut.edu.cn/info/1020/17247.htm' })).date,
    '',
  );
  const unrelated = {
    ...changed({ url: 'https://chuangxin.dlut.edu.cn/info/1020/999999.htm' }),
    key: 'other',
  };
  assert(!isRegistration(unrelated));
  assert.equal(plan(noon, unrelated).date, '2027-01-08');
  assert.equal(plan(noon, unrelated).origin, 'notice:other');
});

function repository() {
  let state = initialSnapshot();
  const db = planRepository(
    {
      load: () => state,
      commit: (_, next) => {
        state = next;
      },
    },
    { now: () => early },
  );
  return { add: (task: TaskInput) => db.dispatch({ type: 'add', task }), read: () => db.read().tasks };
}

test('两个入口连续保存或遇到旧版原文计划时保留第一次设置的日期、标题和提醒', async () => {
  const next = { ...plan(early), ...reviewSource };
  for (const first of [next, plan(early)]) {
    const db = repository();
    const original = {
      ...first,
      title: '我自己安排的复核',
      date: '2027-01-06',
      remindAt: early + 3600000,
    };
    await Promise.all([db.add(original), db.add(next), db.add(plan(early))]);
    const tasks = db.read();
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].title, original.title);
    assert.equal(tasks[0].date, original.date);
    assert.equal(tasks[0].remindAt, original.remindAt);
    assert(isReviewTask(tasks[0]));
  }
});

test('不合并同名的个人计划，也不吞掉同一来源的不同办理步骤', async () => {
  const db = repository();
  const title = registration.planTitle;
  await db.add({ title });
  await db.add({ ...reviewSource, title });
  await db.add({ ...reviewSource, actionId: 'different-step', title });
  assert.equal(db.read().filter(isReviewTask).length, 1);
  assert.equal(db.read().length, 3);
  for (const d of seed.deadlines.filter((x) => x.sourceId === 'mcm27')) {
    const task = {
      title: d.title,
      sourceId: d.sourceId,
      actionId: d.id,
      origin: 'source:mcm27',
      date: d.deadlineDate,
    };
    await db.add(task);
    await db.add(task);
  }
  assert.equal(db.read().filter((t) => t.sourceId === 'mcm27').length, 2);
});

test('校本部和盘锦的同项目从两个入口并发提交，只保留首个个人安排和原文', async () => {
  const main = originFor(exchange.url),
    pj = originFor(exchange.panjin.url);
  const linked = {
    title: exchange.planTitle,
    sourceId: exchange.eventId,
    actionId: 'review-registration',
    sourceDate: exchange.day,
    origin: main,
    date: '2027-03-29',
  };
  for (const origin of [main, pj]) {
    const db = repository();
    const first = { title: '先和同学核对', origin, date: '2027-03-24', remindAt: early + 3600000 };
    await Promise.all([db.add(first), db.add(linked), db.add({ ...linked, origin: pj })]);
    const saved = db.read();
    assert.equal(saved.length, 1);
    for (const key of ['title', 'date', 'origin', 'remindAt'] as const)
      assert.equal(saved[0][key], first[key]);
    await db.add({ ...linked, origin: pj, actionId: 'other-step' });
    assert.equal(db.read().length, 2);
  }
});
