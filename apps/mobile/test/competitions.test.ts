import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  all,
  cash,
  findContest,
  filterContest,
  fit,
  linksFor,
  approvedContestLink,
  matchRules,
  matchesContest,
  phase,
  sortRows,
  quota,
  toggleFilter,
  updated,
  contestTask,
} from '../src/competitions/catalogue';
import {
  applicableRows,
  defaults,
  savePolicy,
  validatePreferences,
  type Rule,
} from '../src/competitions/model';
import { readPolicy, summaryFor, visibleScope } from '../src/competitions/policy';
import { browserLauncher } from '../src/platform/policy';

const cad = findContest('tianchi-532538')!;
const ict = findContest('cannjudge-ictcompetition')!;
const sample = (text: string) => readPolicy([{ page: 1, text, scan: false }]);
const doc = sample(
  '2024级学院推免竞赛目录\n1. 全球校园人工智能算法精英大赛 B\n2. 华为 ICT 大赛\n3. 国际大学生数学建模竞赛（MCM/ICM）\n4. 全国大学生数学建模竞赛',
);
test('contest catalogue: public fields, deterministic statuses, no raw descriptions, contacts or personal data', () => {
  assert.equal(all.length, 274);
  assert.equal(new Set(all.map((c) => c.id)).size, 274);
  assert.equal(all.filter((c) => c.checked).length, 22);
  assert.equal(all.filter((c) => c.url).length, 273);
  assert.equal(all.filter((c) => phase(c, updated) === '报名候选').length, 35);
  assert.equal(all.filter((c) => phase(c, '2026-12-27') === '报名候选').length, 31);
  assert.equal(all.filter((c) => phase(c, '2026-12-28') === '报名候选').length, 26);
  assert.equal(all.filter((c) => phase(c, '2026-12-28') === '练习评测').length, 4);
  assert.doesNotMatch(
    JSON.stringify(all),
    /xwechat|wxid_|[a-z]:\\\\|"(profile|scores|winnersList|description|fit|search)"\s*:/i,
  );
  for (const row of all) for (const [, url] of linksFor(row)) assert(approvedContestLink(row.id, url));
});
test('contest phases: final round, practice, canceled signup and expired rows do not create enrollment plans', () => {
  assert.equal(phase(ict, updated), '需晋级');
  assert.equal(contestTask(ict, updated), null);
  assert.equal(phase(cad, '2027-02-15'), '报名候选');
  assert.equal(phase(cad, '2027-02-16'), '已截止');
  assert.equal(contestTask(cad, '2027-02-16'), null);
  assert.equal(phase({ ...cad, signup: 'closed' }, updated), '已截止');
  assert.equal(phase({ ...cad, deadline: undefined }, updated), '时间待核');
  assert.equal(contestTask({ ...cad, practice: true }, updated), null);
  assert.equal(contestTask(cad, updated)?.origin, 'contest:' + cad.id);
});
test('contest evidence: pooled prizes and effective teams remain separate from registrations and stale ratios', () => {
  const png = findContest('tianchi-532537')!;
  assert.equal(cad.cny, 50000);
  assert.equal(cad.slots, 3);
  assert.equal(cad.cny! + png.cny!, cad.pool!.cny);
  assert.equal(cad.board!.rank, 257);
  assert.equal(cad.board!.positive, 256);
  assert.equal(png.board!.rank, 402);
  assert.equal(quota(cad, updated), 3 / 257);
  assert.equal(quota(cad, '2026-12-27'), null);
  assert.equal(
    all.filter((c) => c.counts).reduce((n, c) => n + c.awarded!, 0),
    779,
  );
  assert.equal(cash(findContest('tianchi-532515')!), false);
  assert(all.filter((c) => c.prizeMode === 'originalCurrency').every((c) => c.cny == null));
  const kdd = all.find((c) => c.final)!;
  assert.equal(kdd.final!.teams, 35);
  assert.equal(kdd.final!.winners, 10);
});
test('contests: filter intersections, local preference range, multi-token and full-width lookup', () => {
  assert(matchesContest(cad, 'ＣＡＤ２ＢＩＭ 天池'));
  assert(matchesContest(ict, '华为 ICT 算子'));
  assert(filterContest(ict, ['需晋级', '提供算力'], updated, []));
  assert(!filterContest(ict, ['报名候选'], updated, []));
  assert(filterContest(cad, ['有奖金', '已核验', '只看收藏'], updated, ['contest:' + cad.id]));
  assert.deepEqual(toggleFilter(['预告', '实习机会'], '报名候选'), ['实习机会', '报名候选']);
  const pref = { ...defaults(), interests: 'CAD2BIM' };
  const p = fit(cad, pref, '2026-12-28');
  assert.deepEqual(p.hit, ['cad2bim']);
  assert.equal(p.known, 50);
  assert.equal(p.upper - p.lower, 50);
  assert.equal(fit(ict, defaults(), updated).known, 0);
  assert.equal(sortRows([ict, cad], '核验奖金', updated, pref)[0].id, cad.id);
});
test('policy matching: alias, main contest and track only. Domestic, statistical and international modeling are distinct', () => {
  assert.equal(doc.rows.length, 4);
  const summary = summaryFor(doc, '');
  assert.equal(summary.linked.size, 3);
  assert.equal(summary.ids.size, 14);
  assert.equal(matchRules(doc.rows, ict)[0].basis, '赛道');
  assert.equal(matchRules(doc.rows, findContest('aicomp-3700')!)[0].basis, '主赛事');
  assert.equal(matchRules(doc.rows, 'mcm27').length, 1);
  const misleading = [
    '全国大学生数学建模竞赛',
    '全国大学生统计建模大赛',
    'AI',
    'AIC',
    '华为',
    '全球校园人工智能算法精英大赛（不含本专业）',
    '华为ICT大赛不予认定',
  ];
  for (const title of misleading)
    assert.equal(
      matchRules([{ title, page: 1 }], 'mcm27').length +
        matchRules([{ title, page: 1 }], ict).length +
        matchRules([{ title, page: 1 }], findContest('aicomp-3700')!).length,
      0,
    );
});
test('policy scope: certificate boundary is independent of the season and of personal calendar dates', () => {
  const rows: Rule[] = [
    { title: '全国大学生数学建模竞赛', number: 1, page: 1, level: 'B', through: '2025-10-25' },
    { title: '全国大学生数学建模竞赛', number: 1, page: 2, level: 'C', from: '2025-10-26' },
  ];
  assert.equal(applicableRows({ ...doc, rows }, '').length, 2);
  assert.equal(applicableRows({ ...doc, rows }, '2025-10-25')[0].level, 'B');
  assert.equal(applicableRows({ ...doc, rows }, '2025-10-26')[0].level, 'C');
  assert.equal(
    visibleScope({ ...doc, faculty: 'math' }, { campus: 'unknown', cohort: 2024, faculty: 'software' }),
    '学院不符',
  );
  assert.equal(
    visibleScope({ ...doc, faculty: 'math' }, { campus: 'unknown', cohort: 2025, faculty: 'math' }),
    '入学年级不符',
  );
});
test('generic policy import: use actual content, keep only named entries, reject unrelated or sensitive lists', () => {
  assert.throws(() => sample('高水平论文期刊目录\n序号 期刊名称\nIEEE Transactions'), /期刊目录/);
  assert.throws(() => sample('推免生名单\n姓名 学号 竞赛名称'), /个人名单/);
  assert.throws(() => sample('不予认定的竞赛：\n华为 ICT 大赛'), /未读到/);
  assert.throws(() => sample('无文本'), /未读到/);
  assert.throws(() => sample('a'.repeat(18001)), /文字量/);
  const custom = sample(
    '奖学金目录\n1. 未来城市创意挑战赛 A\n2. 华为 ICT 大赛\n3. 华为 ICT 大赛不计分\n4. https://example.com/竞赛\n学号 1234567890',
  );
  assert.equal(custom.purpose, '奖学金');
  assert.equal(custom.rows.length, 2);
  assert.equal(custom.rows[0].level, 'A');
  assert(!JSON.stringify(custom).includes('1234567890'));
  assert(!JSON.stringify(custom).includes('https'));
  assert.equal(summaryFor(custom, '').ids.size, 1);
});
test('identical imports after storage retain one ID, while changes in scope, edits or level need a new name', () => {
  const fresh = {
    ...doc,
    rows: [{ title: '华为 ICT 大赛', level: 'A', section: '表 1', number: 1, page: 1, scan: true }],
  };
  const first = savePolicy(defaults(), fresh, '');
  const incoming = { ...fresh, id: 'second' };
  const again = savePolicy(first, incoming, '2025-10-26');
  assert.deepEqual(again.lists, first.lists);
  assert.equal(again.active, first.active);
  assert.equal(again.certificate, '2025-10-26');
  assert.throws(() => savePolicy(first, { ...incoming, faculty: 'math' }, ''), /同名/);
  assert.throws(
    () => savePolicy(first, { ...incoming, rows: [{ ...incoming.rows[0], level: 'B' }] }, ''),
    /同名/,
  );
  const edited = savePolicy(
    first,
    { ...fresh, rows: [{ ...fresh.rows[0], title: '示例竞赛', edited: true }] },
    '',
  );
  assert.throws(() => savePolicy(edited, incoming, ''), /同名/);
  const two = savePolicy(edited, { ...incoming, label: '另一份' }, '');
  assert.equal(two.lists.length, 2);
  assert.throws(() => savePolicy(two, { ...two.lists[0], label: first.lists[0].label }, ''), /同名/);
  assert.equal(first.lists[0].rows[0].title, '华为 ICT 大赛');
});

test('policy state: bounded schema drops embedded text and links, malformed dates, duplicated IDs and orphaned selections fail', () => {
  const source = {
    ...doc,
    rawText: 'do not save',
    rows: [{ ...doc.rows[0], url: 'https://invalid.test' }],
  };
  const prefs = validatePreferences({ ...defaults(), lists: [source], active: source.id });
  assert.doesNotMatch(JSON.stringify(prefs), /do not save|invalid\.test/);
  assert.throws(() => validatePreferences({ ...prefs, certificate: '2025-02-29' }));
  assert.throws(() => validatePreferences({ ...prefs, active: 'other' }));
  assert.throws(() => validatePreferences({ ...prefs, lists: [source, source] }));
});
test('contest browser: allow only exact, prebundled HTTPS evidence for this ID. Never launch a policy URL', async () => {
  const opened: string[] = [];
  const browser = browserLauncher({
    online: async () => true,
    external: async (u) => {
      opened.push(u);
    },
    panel: async () => assert.fail('expected system browser'),
    copy: async () => {},
  });
  for (const denied of [
    'https://example.org',
    cad.url + '?redirect=1',
    'javascript:alert(1)',
    'http://t.cn/AXYaeQSu',
    ict.url!,
  ]) {
    assert.match(await browser.contest(cad.id, denied), /拦截/);
  }
  assert.deepEqual(opened, []);
  await browser.contest(cad.id, cad.url!);
  assert.deepEqual(opened, [cad.url]);
});

import {
  programmingScope,
  programming,
  schoolLinks,
  schoolMatches,
  schoolResults,
  signUpEnds,
  schools,
} from '../src/competitions/school';
test('campus sources use the correct competition and campus scope, including the noon Beijing cutoff', () => {
  assert.equal(schools.length, 15);
  assert.equal(new Set(schools.map((i) => i.source.id)).size, 15);
  assert(schools.every((r) => r.source.url.startsWith('https://chuangxin.dlut.edu.cn/info/1020/')));
  assert.deepEqual(schoolMatches('ＤＯＪ'), [programming]);
  assert.deepEqual(schoolMatches('MCM'), []);
  assert.equal(schoolMatches('CUMCM').length, 1);
  const links = (title: string) => schoolLinks({ title, page: 1 }).map((i) => i.source.id);
  assert.deepEqual(links('国际大学生数学建模竞赛'), []);
  assert.deepEqual(links('全国大学生数学建模竞赛'), ['dut-competition-16277']);
  assert.deepEqual(links('全国大学生统计建模大赛'), ['dut-competition-15637']);
  assert.deepEqual(links('ACM-ICPC国际大学生程序设计竞赛'), []);
  assert.deepEqual(links('华为ICT大赛'), ['dut-ict-11']);
  assert.equal(signUpEnds, Date.parse('2027-01-08T12:00:00+08:00'));
  for (const campus of ['lingshui', 'kaifaqu', 'panjin'] as const)
    for (const cohort of [2024, 2025, 2026]) {
      const info = { campus, cohort, faculty: null };
      assert.match(programmingScope(info, signUpEnds - 1), /校区和年级相符/);
      assert.equal(programmingScope(info, signUpEnds), '报名已截止');
    }
  assert.match(
    programmingScope({ campus: 'unknown', faculty: null, cohort: 2026 }, signUpEnds - 1),
    /待确认/,
  );
  assert.match(
    programmingScope({ campus: 'lingshui', faculty: null, cohort: 2023 }, signUpEnds - 1),
    /不符/,
  );
});
test('different editions do not share recognition; a broad prefix is insufficient', () => {
  const lookup = (name: string) => [{ title: name, page: 1 }];
  assert.equal(matchRules(lookup('2026 年美国大学生数学建模竞赛'), 'mcm27').length, 0);
  assert.equal(matchRules(lookup('2027 年美国大学生数学建模竞赛'), 'mcm27').length, 1);
  assert.equal(matchRules(lookup('第十届华为ICT大赛'), ict).length, 0);
  assert.equal(matchRules(lookup('第十一届华为ICT大赛'), ict).length, 1);
  assert.equal(matchRules(lookup('华为ICT大'), ict).length, 0);
  assert.equal(
    matchRules(lookup('2025 全球校园人工智能算法精英大赛'), findContest('aicomp-3700')!).length,
    0,
  );
});
test('generic review preserves +/- and distinguishes an explanatory sentence from a student roster', () => {
  const d = sample('竞赛目录\n1. A+类 校园创新大赛\n2. 华为ICT大赛 B-级\n申请学生姓名须符合要求。');
  assert.deepEqual(
    d.rows.map((r) => [r.title, r.level]),
    [
      ['校园创新大赛', 'A+'],
      ['华为ICT大赛', 'B-'],
    ],
  );
  assert.throws(() => sample('奖学金竞赛\n学生姓名 | 学院 | 竞赛名称\n华为 ICT 大赛'), /个人名单/);
  assert.throws(() => sample('推免资格名单\n姓名 班级\n华为ICT大赛'), /个人名单/);
  const short = sample('数学科学学院 2024级推免\n阿里巴巴全球数学竞赛\n全国大学生数学竞赛');
  assert.equal(short.kind, 'general');
});
test('four tables, adjacent columns, a continued row and a certificate boundary keep their provenance', () => {
  const pages = [
    '未来技术学院 人工智能 未来技术班 创新班 2024 级 推免',
    '',
    '不多于 3 项，不多于 2 项',
    '大连理工大学组织推荐参赛，实质性不同',
    '',
    '证书 2025 年 10 月 25 日及之前，2025 年 10 月 26 日及之后\n表1.1 科技创新类推荐竞赛列表\n证书获取时间在2025年10月25日及之前\n1 校园设计大赛 B 3 华为 ICT 大赛 C',
    '2 校园数学竞赛 A\n表1.2 专业素养类推荐竞赛列表\n证书获取时间在2025年10月25日及之前\n1 国际大学生数学建模竞赛 D\n表2.1 科技创新类推荐竞赛列表\n证书获取时间在2025年10月26日及之后\n1 华为 ICT 大赛 B',
    '表2.2 专业素养类推荐竞赛列表\n证书获取时间在2025年10月26日及之后\n1 校园写作竞赛 C',
    '竞赛积分',
    '申请认定的学生姓名须在相关名单内。',
  ].map((text, index) => ({ text, page: index + 1, scan: false }));
  const list = readPolicy(pages);
  assert.equal(list.kind, 'ai24');
  assert.equal(list.rows.length, 6);
  assert.equal(summaryFor(list, '').distinct, 2);
  const old = summaryFor(list, '2025-10-25'),
    fresh = summaryFor(list, '2025-10-26');
  assert.equal(old.rows.length, 4);
  assert.equal(fresh.rows.length, 2);
  assert.deepEqual(
    matchRules(old.rows, ict).map(({ rule: r }) => [r.page, r.number, r.level]),
    [[6, 3, 'C']],
  );
  assert.deepEqual(
    matchRules(fresh.rows, ict).map(({ rule: r }) => [r.page, r.number, r.level]),
    [[7, 1, 'B']],
  );
  const missingDate = pages.map((p) =>
    p.page === 8 ? { ...p, text: p.text.replace(/证书获取时间.*\n/, '') } : p,
  );
  assert.throws(() => readPolicy(missingDate), /证书时间/);
});

test('程序设计校赛在报名候选、截止日、收录范围和其他筛选间不串场', () => {
  const options: Parameters<typeof schoolResults>[1] = {
    profile: { campus: 'lingshui', cohort: 2024, faculty: null },
    now: Date.parse('2026-12-28T07:30:00+08:00'),
    active: ['报名候选'],
    status: '全部',
  };
  const results = (overrides: Partial<typeof options> = {}) =>
    schoolResults('程序设计校赛', { ...options, ...overrides }).matches;
  assert.deepEqual(results(), [programming]);
  assert.deepEqual(schoolResults('', options).matches, [programming]);
  assert.deepEqual(results({ status: '可加入计划' }), [programming]);
  assert.deepEqual(results({ now: signUpEnds - 1 }), [programming]);
  assert.deepEqual(results({ now: signUpEnds }), []);
  assert.deepEqual(results({ now: signUpEnds, active: ['已截止'] }), [programming]);
  assert.deepEqual(results({ active: ['7 天内截止'] }), []);
  assert.deepEqual(results({ active: ['7 天内截止'], now: Date.parse('2027-01-01T00:00:00+08:00') }), [
    programming,
  ]);
  assert.deepEqual(results({ active: ['7 天内截止'], now: signUpEnds }), []);
  assert.deepEqual(results({ active: ['报名候选', '有奖金'] }), []);
  assert.deepEqual(results({ active: ['只看收藏'] }), []);
  assert.deepEqual(results({ profile: { ...options.profile, cohort: 2023 } }), []);
  assert.deepEqual(results({ profile: { ...options.profile, campus: 'unknown' } }), []);
  assert.deepEqual(
    results({ profile: { ...options.profile, cohort: null }, status: '待核对', active: [] }),
    [programming],
  );
  assert.deepEqual(results({ rules: [] }), []);
  assert.deepEqual(results({ rules: [{ title: '程序设计校赛', page: 1 }] }), [programming]);
  assert.deepEqual(schoolResults('蓝桥杯', options).matches, []);
  assert.deepEqual(results({ now: Date.parse('2026-12-10T12:00:00+08:00') }), []);
});

test('ACM 不跨词、跨字段或在其他英文单词内命中，保留真实组织名和校赛别名', () => {
  const cardiac = all.find((c) => c.title.includes('Cardiac MRI'))!;
  assert(cardiac);
  assert(!matchesContest(cardiac, 'ACM'));
  assert(matchesContest(cardiac, 'Cardiac MRI'));
  assert(!matchesContest({ ...cardiac, id: 'unit-example', title: 'AC', org: 'M' }, 'ACM'));
  assert(!matchesContest({ ...cardiac, id: 'unit-fake', title: 'Macmillan Press' }, 'ACM'));
  assert(all.filter((x) => matchesContest(x, 'ＡＣＭ')).some((x) => x.org?.includes('ACM SIG')));
  assert.deepEqual(schoolMatches('acm'), [programming]);
  assert.deepEqual(schoolMatches('ACM 集训队'), [programming]);
});

test('报名筛选保留待核对入口，缺少偏好不算符合，其他条件仍然有效', () => {
  const now = Date.parse('2026-12-28T07:30:00+08:00');
  const profile = { campus: 'lingshui', faculty: null, cohort: null } as const;
  const options: Parameters<typeof schoolResults>[1] = {
    profile,
    now,
    active: ['报名候选'],
    status: '全部',
  };
  const query = (override: Partial<typeof options>) =>
    schoolResults('ACM', { ...options, ...override });
  assert.deepEqual(query({}), { matches: [], needsProfile: true });
  assert.deepEqual(query({ profile: { ...profile, campus: 'unknown', cohort: 2024 } }), query({}));
  assert.deepEqual(query({ profile: { ...profile, cohort: 2024 } }), {
    matches: [programming],
    needsProfile: false,
  });
  assert.deepEqual(query({ active: [] }), { matches: [programming], needsProfile: false });
  assert(!query({ profile: { ...profile, cohort: 2023 } }).needsProfile);
  assert(!query({ profile: { ...profile, campus: 'unknown', cohort: 2023 } }).needsProfile);
  assert(!query({ now: signUpEnds }).needsProfile);
  assert(!query({ now: Date.parse('2026-12-10T00:00:00+08:00') }).needsProfile);
  assert(!query({ active: ['7 天内截止'] }).needsProfile);
  assert(query({ active: ['7 天内截止'], now: signUpEnds - 1 }).needsProfile);
  assert(!query({ active: ['报名候选', '有奖金'] }).needsProfile);
  assert(!query({ status: '历史通知' }).needsProfile);
  assert(!query({ rules: [] }).needsProfile);
  assert(!schoolResults('蓝桥杯', options).needsProfile);
});
