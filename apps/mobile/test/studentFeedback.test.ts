import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  approvedUrl,
  guideSources,
  withDepartments,
  recommendationScope,
  recommendationSearch,
  type Profile,
  type Seed,
} from '@dut/domain';
import {
  checkFeed,
  collect,
  filter,
  defaults,
  initialFilters,
  noticeMatch,
} from '@dut/content/src/notices/model';
import { validateOpen } from '@dut/content/src/notices/actions';
import {
  academicWinter,
  holidayDay,
  holidayQuery,
  leaveScope,
  preferLeave,
  schoolLeaveURL,
  winter,
} from '../src/campus/dates';
import { studentIntent, helpFor, requestedCampus } from '../src/campus/help';
import { upcomingTalks } from '../src/campus/talks';
import { pages, isCampusPage } from '../src/campus/references';
import { participation, findContest, approvedContestLink } from '../src/competitions/catalogue';

const raw: Seed = JSON.parse(
  readFileSync(new URL('../../../packages/content/dut-campus.seed.json', import.meta.url), 'utf8'),
);
const seed = withDepartments(raw);
const notices = collect(
  checkFeed(
    JSON.parse(
      readFileSync(
        new URL('../../../packages/content/src/notices/snapshot.json', import.meta.url),
        'utf8',
      ),
    ),
  ),
);
const today = '2026-12-29';

test('冬假和元旦仅关联本次三份通知，保留不同于本科生放假日的原校历', () => {
  const relevant = notices.filter(leaveScope);
  assert.equal(relevant.length, 3);
  assert.ok(relevant.some((n) => leaveScope(n) === 'panjin'));
  const holidayHits = notices.filter((n) => n.title.includes('元旦'));
  const original = [...holidayHits];
  assert.equal(preferLeave(holidayHits, 'lingshui')[0].refs[0].source.host, 'www');
  assert.equal(preferLeave(holidayHits, 'panjin')[0].refs[0].source.host, 'panjin');
  assert.equal(preferLeave(holidayHits, 'kaifaqu')[0].refs[0].source.host, 'kfqxqzhb');
  assert.deepEqual(holidayHits, original);
  assert.ok(validateOpen('kfqxqzhb', schoolLeaveURL));
  assert.ok(notices.some((n) => n.title.includes('图书馆2027年元旦') && !leaveScope(n)));
  const n = relevant[0],
    ref = n.refs[0];
  assert.equal(
    leaveScope({ ...n, refs: [{ ...ref, row: { ...ref.row, title: '2028年元旦及寒假安排' } }] }),
    null,
  );
  assert.equal(academicWinter(seed)?.from, '2027-01-11');
  assert.equal(winter.undergrad, '2027-01-10');
  assert.equal(holidayDay('2027-01-01'), 'newYear');
  assert.equal(holidayDay('2027-01-03'), 'newYear');
  assert.equal(holidayDay('2027-01-04'), null);
  assert.equal(holidayDay('2027-01-10'), 'undergrad');
  assert.equal(holidayDay('2027-02-21'), 'undergrad');
  assert.equal(holidayDay('2027-02-22'), 'registration');
  assert.equal(holidayDay('2027-02-23'), 'classes');
  assert.equal(holidayDay('2027-02-24'), null);
  for (const q of ['寒假', '本科生什么时候放寒假', '盘锦校区 寒假', '2027年放假时间'])
    assert.equal(holidayQuery(q, today), 'undergrad');
  for (const q of ['元旦', '2027年元旦放几天', '明年元旦'])
    assert.equal(holidayQuery(q, today), 'newYear');
  for (const q of [
    '2026元旦',
    '2028寒假',
    '元旦图书馆',
    '寒假实习',
    '上课时间',
    '寒假停电',
    '2027国庆',
    '元旦值班',
    '今年元旦',
  ])
    assert.equal(holidayQuery(q, today), null, q);
  assert.equal(holidayQuery('元旦', '2027-12-22'), null);
});

test('学生检索样本按标题、来源、主题区分，保留未命中状态', () => {
  for (const q of ['讲座', '实习']) {
    const results = filter(notices, { ...initialFilters(), q }, defaults(), today);
    const direct = notices.filter((n) => n.title.includes(q));
    assert.ok(direct.length && results.length > direct.length);
    assert.deepEqual(results.slice(0, direct.length), direct);
    assert.ok(results.slice(direct.length).every((n) => noticeMatch(n, q) !== 'title'));
  }
  const travel = filter(notices, { ...initialFilters(), q: '交通' }, defaults(), today);
  assert.ok(!travel.some((n) => n.title.includes('开题报告提交通知')));
  assert.equal(studentIntent('交通'), 'travel');
  assert.equal(studentIntent('提交通知'), undefined);
});

test('常用说法、地区与去返方向分开；来源不能拼接用户输入', () => {
  for (const q of ['自习', '插座', '在哪自习', '座位']) assert.equal(studentIntent(q), 'study');
  for (const q of ['送站', '班车', '营口东站', '盘锦北站']) assert.equal(studentIntent(q), 'travel');
  for (const q of ['调档', '复试', '研究生', '拟录取']) assert.equal(studentIntent(q), 'admission');
  for (const q of ['汉语', '留学生', '语伴']) assert.equal(studentIntent(q), 'exchange');
  assert.equal(studentIntent('停电'), 'power');
  assert.equal(studentIntent('暑期实习'), 'work');
  assert.equal(requestedCampus('盘锦站', 'lingshui'), 'panjin');
  assert.match(helpFor('study', 'kaifaqu', '自习').body, /三层带插座/);
  assert.match(helpFor('travel', 'panjin', '送站').body, /先按车票选择/);
  assert.match(helpFor('travel', 'panjin', '去营口东站').body, /16:15.*营口东站.*假/);
  assert.doesNotMatch(helpFor('travel', 'panjin', '盘锦站').body, /16:15/);
  assert.ok(helpFor('admission', 'unknown', '复试', 'fhss').links.includes('fhss'));
  assert.equal(helpFor('admission', 'unknown', '复试', 'fhss').links[0], 'fhssAdmissions');
  assert.ok(helpFor('admission', 'unknown', '调档', 'fhss').links.includes('records'));
  assert.equal(studentIntent('设计院'), 'work');
  assert.ok(helpFor('work', 'unknown', '设计院').links.includes('design'));
  assert.equal(studentIntent('language partner'), 'exchange');
  assert.ok(helpFor('power', 'kaifaqu', '停电').links.includes('outage'));
  assert.ok(!helpFor('power', 'panjin', '停电').links.includes('outage'));
  for (const [, url] of Object.values(pages)) {
    assert.ok(isCampusPage(url));
    assert.match(url, /^https:\/\/(?:[a-z0-9-]+\.dlut\.edu\.cn|www\.panjin\.gov\.cn)\//);
    assert.equal(isCampusPage(url + '?new=1'), false);
  }
});

test('盘锦校区：离校不展示来校方案，三个车站和大连校区不混用', () => {
  const way = (q: string) => helpFor('travel', 'panjin', q);
  for (const q of ['学校到盘锦站', '盘锦站', '去盘锦火车站', '盘锦校区到盘锦站']) {
    assert.equal(way(q).title, '盘锦校区 → 盘锦站', q);
    assert.match(way(q).body, /辽东湾 2 路转 T1/);
    assert.ok(!way(q).links.includes('rail'));
    assert.match(way(q).warning!, /未核实/);
  }
  assert.equal(way('盘锦站到学校').title, '盘锦站 → 盘锦校区');
  assert.match(way('从盘锦北站回学校').body, /81 路/);
  assert.doesNotMatch(way('学校去盘锦北站').body, /81 路|T1/);
  assert.match(way('营口东站到盘锦校区').body, /08:15/);
  assert.match(way('盘锦校区去大连校区').body, /东门外/);
  assert.doesNotMatch(way('去火车站').body, /16:15|T1/);
});

test('学术报告只显示未来七天尚未开讲的已核时间，并尊重校区来源', () => {
  const at = (d: string) => Date.parse(d + '+08:00');
  const get = (day: string) => upcomingTalks(at(day), 'lingshui', '');
  assert.equal(get('2026-12-23T19:30').length, 0);
  assert.equal(get('2026-12-29T19:30').length, 2);
  assert.equal(get('2026-12-30T13:30').length, 1);
  assert.equal(get('2026-12-30T14:30').length, 0);
  assert.equal(upcomingTalks(at('2026-12-29T19:30'), 'panjin', '').length, 0);
  assert.equal(upcomingTalks(at('2026-12-29T19:30'), 'lingshui', 'ss').length, 0);
});

test('搜索只按入学年级匹配，跨学院、毕业届别、招生年份不套用本人的计分表', () => {
  const mine: Profile = { faculty: 'math', campus: 'lingshui', cohort: 2024 };
  const get = (q: string) => recommendationSearch(q, mine);
  assert.deepEqual(get('保研'), mine);
  assert.equal(get('数院 23级 推免')?.cohort, 2023);
  assert.equal(get('2025级数院推免')?.cohort, 2025);
  assert.equal(get('2025年数院推免')?.cohort, null);
  assert.equal(get('2027届保研')?.cohort, null);
  assert.equal(get('软件学院推免')?.cohort, null);
  assert.equal(get('软件学院推免')?.faculty, 'software');
  for (const q of [
    '2027年接收推免生',
    '数院推免复试',
    '人文学院推免',
    '软院和数院推免',
    '2023级和2024级保研',
  ])
    assert.equal(get(q), undefined, q);
});

test('数院推荐按学院和年级，申请接收按招生年度，原始种子和其他指南不变', () => {
  const profile: Profile = { faculty: 'math', campus: 'lingshui', cohort: 2024 };
  const steps = seed.guides.find((g) => g.id === 'recommend')!.steps;
  assert.ok(!raw.sources.some((s) => s.id === 'math-ug'));
  assert.deepEqual(guideSources(steps[0], profile), ['math-ug']);
  assert.deepEqual(guideSources(steps[1], profile), ['graduate', 'receive27']);
  assert.deepEqual(guideSources(steps[2], profile), ['math-ug', 'graduate']);
  assert.equal(recommendationScope(profile), 'math24');
  assert.equal(recommendationScope({ ...profile, faculty: 'future-ai' }), 'ai24');
  assert.equal(recommendationScope({ ...profile, cohort: 2023 }), null);
  assert.equal(recommendationScope({ ...profile, faculty: null }), null);
  for (const faculty of ['math', 'software', 'other', 'future-ai', null]) {
    for (const id of guideSources(steps[0], { ...profile, faculty })) {
      const link = seed.sources.find((s) => s.id === id)!;
      assert.ok(link && approvedUrl(link.url, 'official'));
      assert.ok(!link.historicalExample);
      if (id.endsWith('-ug')) {
        assert.ok(!approvedUrl(link.url.replace('htm', 'html'), 'official'));
        assert.ok(!approvedUrl(link.url, 'community'));
      }
    }
  }
});

test('新手标签与实际参赛资格分开，规则链接和赛季绑定', () => {
  const c = findContest('devpost-32197')!;
  const rules = participation(c)!;
  assert.ok(rules && approvedContestLink(c.id, rules.url));
  assert.match(rules.scope, /居住地/);
  assert.equal(approvedContestLink(c.id, rules.url + '?a'), false);
  assert.equal(participation({ ...c, deadline: '2028-03-11' }), null);
});
