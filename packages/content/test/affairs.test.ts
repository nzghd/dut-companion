import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBeijingTime, type Profile } from '@dut/domain';
import { loadSeed } from '../src';
import { collect, type Notice } from '../src/notices/model';
import { returnDay, returnMilestone, schoolLeaveURL } from '../src/notices/academic';
import raw from '../src/notices/snapshot.json';
import { checkFeed } from '../src/notices/model';
import { activeDue, registration } from '../src/notices/registration';
import { planFor, calendarFile, facultyUpdates } from '../src/notices/actions';
import {
  campusAffairs,
  exam,
  exchange,
  editionFor,
  matchesStep,
  booking,
  suggested,
  evidenceStatus,
  lookupChange,
  sameNoticePlan,
  actionable,
} from '../src/notices/affairs';

const items = collect(checkFeed(raw));
const seed = loadSeed();
const profile: Profile = { campus: 'lingshui', cohort: 2024, faculty: 'future-ai' };
const at = (day: string, time = '10:00') => parseBeijingTime(day, time);
const now = at('2026-12-30');
const row = (end: string) => items.find((n) => n.key.endsWith(end))!;
const cpc = row('/17287.htm'),
  mcm = row('/17247.htm'),
  ncre = row('/10093.htm');
const publicList = (p: Profile = profile, instant = now, ns = items) =>
  campusAffairs(seed, ns, p, instant);
test('美赛同一官方事项下的报名和缴费相互独立，校区限制在各入口一致', () => {
  const event = publicList().find((e) => e.eventId === 'mcm27')!;
  assert.equal(event.notice?.key, mcm.key);
  assert.equal(event.state, 'active');
  assert.deepEqual(
    event.steps.map((s) => s.id),
    ['mcm27-register', 'mcm27-pay'],
  );
  assert.ok(event.steps.every((s) => s.due === '2026-12-31' && !s.time));
  assert.equal(
    publicList({ ...profile, campus: 'panjin' }).find((e) => e.eventId === 'mcm27')?.canPlan,
    true,
  );
  for (const campus of ['kaifaqu', 'unknown'] as const)
    assert.equal(publicList({ ...profile, campus }).find((e) => e.eventId === 'mcm27')?.canPlan, false);
  const saved = { origin: 'source:mcm27', sourceId: event.eventId, actionId: event.steps[0].id };
  assert.ok(matchesStep(event, event.steps[0], saved));
  assert.ok(!matchesStep(event, event.steps[1], saved));
  assert.ok(!matchesStep(event, event.steps[0], { origin: 'notice:' + mcm.key }));
  assert.equal(
    publicList(profile, at('2027-01-01')).find((e) => e.eventId === 'mcm27')?.state,
    'closed',
  );
});
test('报名只在开放窗口生效，考试 16:00 和校赛 12:00 分开，不臆算个人缴费时刻', () => {
  const before = at('2027-01-13', '15:59'),
    end = before + 60000;
  assert.equal(activeDue(ncre, exam.day, before), true);
  assert.equal(activeDue(ncre, exam.day, end), false);
  assert.equal(planFor(ncre, exam.day, end).date, '');
  assert.equal(planFor(ncre, '2027-01-10', at('2027-01-10')).date, '2027-01-12');
  assert.equal(
    publicList(profile, at('2026-12-24', '09:59')).find((e) => e.eventId === exam.eventId)?.canPlan,
    false,
  );
  const event = publicList(profile, before).find((e) => e.eventId === exam.eventId)!;
  assert.equal(event.steps.length, 1);
  assert.equal(event.steps[0].time, '16:00');
  assert.equal(event.canPlan, true);
  assert.equal(suggested(event.steps[0], before), exam.day);
  assert.equal(publicList(profile, end).find((e) => e.eventId === exam.eventId)?.canPlan, false);
  assert.equal(activeDue(cpc, registration.day, registration.deadline), false);
  assert.equal(
    publicList({ ...profile, cohort: 2023 }).find((e) => e.eventId === registration.eventId)?.canPlan,
    false,
  );
  assert.equal(
    publicList({ ...profile, cohort: 2024 }).find((e) => e.eventId === registration.eventId)?.canPlan,
    true,
  );
});
test('校本部和盘锦的牛津项目使用同一步骤，保留校区原文和不同条件', () => {
  const a = row('/22290.htm'),
    b = row('/56194.htm');
  const results = publicList().filter((e) => e.eventId === exchange.eventId);
  assert.equal(results.length, 1);
  const event = results[0];
  assert.equal(event.notice?.key, a.key);
  assert.equal(event.sources.length, 2);
  const pj = publicList({ ...profile, campus: 'panjin' }).find((e) => e.eventId === exchange.eventId)!;
  assert.equal(pj.notice?.key, b.key);
  assert.notEqual(pj.scope, event.scope);
  const old = { origin: 'notice:' + b.key };
  assert.ok(matchesStep(event, event.steps[0], old));
  assert.ok(!matchesStep(event, event.steps[0], { origin: 'notice:other' }));
  assert.equal(booking(event, event.steps[0]).sourceId, booking(pj, pj.steps[0]).sourceId);
  const uid = (n: Notice) => calendarFile(n, '2027-03-28', now).match(/UID:[^\r]+/)?.[0];
  assert.equal(uid(a), uid(b));
  assert.notEqual(uid(a), uid(cpc));
});
test('通知撤回、日期冲突、同地址换文或过期收藏均不能套用核验时间', () => {
  const replace = (n: Notice) => items.map((x) => (x === ncre ? n : x));
  for (const n of [
    { ...ncre, due: '2027-01-14' },
    { ...ncre, archived: true },
    { ...ncre, multiple: true },
    { ...ncre, refs: ncre.refs.map((r) => ({ ...r, row: { ...r.row, title: '一份新通知' } })) },
  ]) {
    assert.equal(evidenceStatus(n), 'unverified');
    assert.equal(activeDue(n, '2027-01-10', at('2027-01-10')), false);
    assert.equal(
      publicList(profile, now, replace(n)).find((e) => e.eventId === exam.eventId)?.canPlan,
      false,
    );
  }
  const other = {
    ...ncre,
    refs: ncre.refs.map((r) => ({
      ...r,
      row: { ...r.row, url: 'https://jxyxbzzx.dlut.edu.cn/info/1379/99999.htm' },
    })),
  };
  assert.equal(editionFor(other), undefined);
  const without = publicList(
    profile,
    now,
    items.filter((n) => n !== mcm),
  );
  assert.equal(without.find((e) => e.eventId === 'mcm27')?.canPlan, false);
});
test('校方原文与入学年级绑定，历史推免方案和寒假安排不生成虚假截止日', () => {
  const list = publicList();
  const policy = list.find((e) => e.eventId === 'recommend23')!;
  assert.equal(policy.category, 'policy');
  assert.equal(policy.state, 'historical');
  assert.equal(policy.canPlan, false);
  assert.equal(policy.steps.length, 0);
  assert.match(policy.scope, /2023/);
  assert.ok(list.some((e) => e.category === 'calendar' && e.steps.length === 0));
});

test('同一项目的另一份通知日期冲突时，两个入口都暂停建议且可对照旧日期', () => {
  const feed = checkFeed(raw);
  const b = row('/56194.htm');
  const ref = b.refs.find((r) => r.row.url === exchange.panjin.url)!;
  const record = feed.channels[ref.source.id].rows.find((r) => r.url === exchange.panjin.url)!;
  record.due = '2027-04-01';
  const changed = collect(feed);
  const pair = changed.filter((n) => editionFor(n) === exchange);
  assert.equal(pair.length, 2);
  for (const n of pair) {
    assert.ok(n.disputed);
    assert.equal(planFor(n, '2027-03-26', at('2027-03-26')).date, '');
    assert.match(lookupChange({ sourceDate: exchange.day }, n), /保留|个人日期/);
  }
  for (const campus of ['panjin', 'lingshui'] as const) {
    const event = publicList({ ...profile, campus }, now, changed).find(
      (e) => e.eventId === exchange.eventId,
    )!;
    assert.equal(event.canPlan, false);
    assert.throws(() => booking(event, event.steps[0]));
  }
});
test('同栏目同链接重复时，一致信息幂等，冲突信息不能因排序不同而失去警告', () => {
  for (const reverse of [false, true]) {
    const feed = checkFeed(raw);
    const ref = mcm.refs[0],
      batch = feed.channels[ref.source.id];
    const rec = batch.rows.find((r) => r.url === ref.row.url)!;
    batch.rows.push({ ...rec });
    const check = () => collect(feed).find((n) => n.key === mcm.key)!;
    assert.equal(evidenceStatus(check()), 'verified');
    batch.rows.push({ ...rec, due: '2027-01-02' });
    if (reverse) batch.rows.reverse();
    const conflict = check();
    assert.equal(conflict.multiple, true);
    assert.equal(conflict.due, undefined);
    assert.equal(evidenceStatus(conflict), 'unverified');
    assert.throws(() => calendarFile(conflict, '2026-12-30', now, 'pay'));
  }
});
test('按学院原始发布日期只保留十四天内的学生通知，未选择学院时不猜测', () => {
  for (const faculty of ['math', 'software', 'future-ai']) {
    const expected =
      faculty === 'math' ? ['math'] : faculty === 'software' ? ['ss'] : ['aihub', 'futureschool'];
    const actual = facultyUpdates(items, faculty, '2026-12-30');
    assert.ok(actual.length > 0, faculty);
    assert.ok(
      actual.every((n) =>
        n.refs.some(
          ({ source, row }) =>
            expected.includes(source.host) &&
            row.date &&
            row.date >= '2026-12-17' &&
            row.date <= '2026-12-30',
        ),
      ),
    );
    const n = actual[0];
    const shift = (date: string) => ({
      ...n,
      refs: n.refs.map((r) => ({ ...r, row: { ...r.row, date } })),
    });
    assert.deepEqual(
      facultyUpdates(
        [shift('2026-12-16'), shift('2026-12-31'), { ...n, archived: true }],
        faculty,
        '2026-12-30',
      ),
      [],
    );
    assert.equal(facultyUpdates([shift('2026-12-17')], faculty, '2026-12-30').length, 1);
  }
  for (const f of ['other', '', null, 'unknown'])
    assert.deepEqual(facultyUpdates(items, f, '2026-12-30'), []);
});
test('返校安排的日期有上下界且独立于任何报名截止时间', () => {
  const term = items.find((n) => n.refs.some((r) => r.row.url === schoolLeaveURL))!;
  assert.equal(returnDay(term, '2026-12-17'), '');
  assert.equal(returnDay(term, '2027-01-13'), '2027-02-21');
  assert.equal(returnDay(term, '2027-02-22'), returnMilestone.date);
  assert.equal(returnDay(term, '2027-02-23'), '');
  assert.equal(returnDay({ ...term, archived: true }, '2027-01-13'), '');
  assert.equal(returnDay(undefined, '2027-01-13'), '');
  assert.equal(publicList().find((e) => e.eventId === returnMilestone.eventId)?.steps.length, 0);
});
test('首页按尚未安排的步骤推荐，跨校区原文可识别，未知或独立计划互不覆盖', () => {
  const all = publicList();
  const event = all.find((e) => e.eventId === 'mcm27')!;
  const [a, b] = event.steps.map((s) => booking(event, s));
  assert.equal(sameNoticePlan(a, b), false);
  const remaining = (tasks: (typeof a)[]) =>
    actionable(all, tasks, '2026-12-30').some((e) => e === event);
  assert.equal(remaining([]), true);
  assert.equal(remaining([a]), true);
  assert.equal(remaining([a, b]), false);
  const original = { origin: 'notice:' + row('/22290.htm').key },
    other = { origin: 'notice:' + row('/56194.htm').key };
  assert.equal(sameNoticePlan(original, other), true);
  assert.equal(
    sameNoticePlan(original, { ...other, sourceId: exchange.eventId, actionId: 'another-step' }),
    false,
  );
  assert.equal(sameNoticePlan({}, {}), false);
  assert.equal(sameNoticePlan(original, { origin: 'notice:' + ncre.key }), false);
  assert.equal(sameNoticePlan({ origin: 'notice:some-place' }, { origin: 'notice:elsewhere' }), false);
});
