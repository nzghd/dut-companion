import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../../content/dut-campus.seed.json';
import {
  type Clock,
  type Profile,
  type Seed,
  applicability,
  approvedUrl,
  beijingDate,
  browserMode,
  nextDone,
  search,
  taskKey,
} from '../src';

const seed = raw as Seed;
const first: Profile = { campus: 'lingshui', faculty: null, cohort: null };
const notification = seed.sources.find((s) => s.id === 'mcm27')!;
const actions = seed.deadlines.filter((d) => d.sourceId === notification.id);
const clock: Clock = { now: () => Date.parse('2026-12-27T00:01:00+08:00') };
const today = beijingDate(clock.now());

test('M1 · 离线检索美赛，原文信息及两个日期精度的动作完整', () => {
  assert.equal(today, '2026-12-27');
  const [top] = search(seed, ' 美 赛 ');
  assert.equal(top.type, 'source');
  assert.equal(top.id, notification.id);
  assert.equal(top.title, '2027 年美赛大工报名通知');
  assert.equal(notification.publisher, '创新创业学院');
  assert.equal(notification.publishedOn, '2026-12-01');
  assert.match(notification.scopeNote, /凌水、盘锦。开发区另行通知/);
  assert.equal(approvedUrl(notification.url), true);
  assert.equal(browserMode(notification), 'browserSheet');
  assert.deepEqual(
    actions.map((a) => [a.id, a.deadlineDate, a.precision]),
    [
      ['mcm27-register', '2026-12-31', 'date'],
      ['mcm27-pay', '2026-12-31', 'date'],
    ],
  );
});

test('M1 · 赛事检索覆盖年份、校区、分类、全半角、独立办理事项和截止日', () => {
  for (const query of [
    '2027 美赛',
    '美赛 盘锦',
    '比赛',
    '竞赛',
    '开发区 美赛',
    '美赛 缴费',
    '美赛 报名',
    '数模',
    '数学建模',
    'MCM',
    'ＩＣＭ',
    '赛事年份2027',
    '2026-12-31',
    '2027 美赛 · 缴费',
  ]) {
    const ids = search(seed, query)
      .slice(0, 3)
      .map((h) => h.id);
    assert.ok(ids.includes('mcm27'), `${query} 的前三项为 ${ids}`);
  }
  assert.deepEqual(search(seed, '比赛'), search(seed, '竞赛'));
  assert.deepEqual(search(seed, '数模'), search(seed, '数学建模'));
  const generic = {
    ...notification,
    id: 'other',
    title: '其他比赛',
    keywords: ['比赛', '数模'],
    eventYear: 2030,
    note: '仅作测试',
  };
  const withOther = { ...seed, sources: [...seed.sources, generic] };
  assert.ok(search(withOther, '赛事年份2030').some((h) => h.id === generic.id));
  for (const query of ['MCM', 'ICM', '美赛']) {
    assert.ok(!search(withOther, query).some((h) => h.id === generic.id));
  }
});

test('A03 · 重复加入两个动作各得一条，重复完成和撤销幂等，状态相互独立', () => {
  const states = new Map<string, boolean>();
  for (const action of [...actions, ...actions]) {
    const key = taskKey(notification.id, action.id);
    if (!states.has(key)) states.set(key, false);
  }
  assert.equal(states.size, 2);
  assert.notEqual(taskKey('a', 'b:c'), taskKey('a:b', 'c'));
  const [register, pay] = states.keys();
  for (const target of [true, true, false, false]) {
    states.set(register, nextDone(states.get(register)!, target));
    assert.equal(states.get(register), target);
    assert.equal(states.get(pay), false);
  }
});

test('A04 · 四种校区继承同一原文的边界，未知不推荐，赛事年份与年级分开', () => {
  for (const [campus, code, eligible] of [
    ['lingshui', 'eligible', true],
    ['panjin', 'eligible', true],
    ['kaifaqu', 'separate', false],
    ['unknown', 'unknown', false],
  ] as const) {
    for (const action of actions) {
      const state = applicability(notification, { campus, cohort: 2024, faculty: null }, today, action);
      assert.equal(state.code, code);
      assert.equal(state.eligible, eligible);
      if (campus === 'kaifaqu') assert.match(state.label, /开发区另行通知/);
      if (campus === 'unknown') assert.match(state.label, /确认适用校区/);
    }
  }
  const missing = { ...notification, campuses: undefined };
  assert.equal(applicability(missing, first, today, actions[0]).eligible, false);
  assert.equal(
    applicability(notification, first, today, { ...actions[0], sourceId: 'other' }).eligible,
    false,
  );
});

test('A05 · 北京时间截止日不补时刻，次日历史可搜索且不可新增日期计划', () => {
  const before = beijingDate(Date.parse('2026-12-31T15:59:59.999Z'));
  const after = beijingDate(Date.parse('2026-12-31T16:00:00.000Z'));
  assert.equal(before, '2026-12-31');
  assert.equal(after, '2027-01-01');
  for (const action of actions) {
    const current = applicability(notification, first, before, action);
    assert.equal(current.eligible, true);
    assert.equal(current.label, '今日截止，具体时间见原文');
    for (const campus of ['lingshui', 'unknown', 'kaifaqu'] as const) {
      const state = applicability(notification, { ...first, campus }, after, action);
      assert.equal(state.eligible, false);
      assert.equal(state.expired, true);
      assert.match(state.label, /已过期/);
      if (campus === 'kaifaqu') assert.match(state.label, /另行通知/);
    }
  }
  assert.equal(search(seed, '美赛')[0].id, notification.id);
});
