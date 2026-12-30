import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registry, byHost, channels, coreIds, directory } from '../src/notices/sources';
import {
  articleURL,
  acceptableTitle,
  checkFeed,
  combine,
  collect,
  defaults,
  freshFeed,
  filter,
  initialFilters,
  marked,
  mark,
  noticeMatch,
  preferences,
  stats,
  withSaved,
  type Batch,
  type Feed,
  type Story,
} from '../src/notices/model';
import {
  calendarFile,
  focusFilter,
  planFor,
  subscriptionIds,
  validateOpen,
  watchSummary,
} from '../src/notices/actions';
import { deadlineOf, detail, parseList } from '../src/notices/parse';
import { dueChannels, permitted, reconcile, refresh, ttl, type Send } from '../src/notices/refresh';
import { endpoint, readPublished } from '../src/notices/endpoint';
import { service } from '../../../scripts/notices/service.mts';

const day = '2026-12-28',
  time = Date.parse(day + 'T04:00:00Z'),
  iso = new Date(time).toISOString();
const source = registry.get('www')!;
const row: Story = {
  title: '关于开展2024级学生冬季志愿者报名的最新通知',
  url: 'https://www.dlut.edu.cn/info/1001/31716.htm',
  date: '2026-12-27',
};
const batch = (rows: Story[]): Batch => ({ state: 'ok', rows, at: iso, seen: iso });
const base = (): Feed => ({ v: 1, channels: { www: batch([row]) } });
const feed = () =>
  checkFeed(JSON.parse(readFileSync(new URL('../src/notices/snapshot.json', import.meta.url), 'utf8')));
const page =
  '<title>学校通知</title><ul><li><a href="../info/1001/31716.htm">' +
  row.title +
  '</a><span>2026年12月27日</span></li></ul>';
const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/html;charset=utf-8' } });
const quick = {
  now: () => time,
  keys: ['www'],
  pause: async (ms: number) => {
    assert.ok(ms >= 1000);
  },
};
test('public registry stays within its approved campus directory', () => {
  assert.equal(registry.size, channels.length);
  assert.ok(byHost.size >= 80 && channels.length >= 100);
  for (const s of channels) {
    assert.equal(new URL(s.url).origin, 'https://' + s.host + '.dlut.edu.cn');
    assert.ok(validateOpen(s.id, s.url));
  }
  for (const d of directory) assert.equal(new URL(d.url).origin, 'https://' + d.host + '.dlut.edu.cn');
  assert.ok(coreIds.every((k) => registry.has(k)));
  const db = feed(),
    xs = collect(db);
  assert.equal(stats(db).usable, channels.length);
  assert.ok(xs.length > 500);
  assert.equal(xs.length, new Set(xs.map((n) => n.key)).size);
  for (const n of xs) {
    for (const r of n.refs) assert.ok(validateOpen(r.source.id, r.row.url));
  }
});
test('ignore scripts, account pages, unrelated hosts and private contact strings', () => {
  for (const raw of [
    'javascript:window.open()',
    '//site.example/info/1111/333.htm',
    'https://www.dlut.edu.cn.attacker.invalid/info/1324/111.htm',
    'https://user@www.dlut.edu.cn/info/1001/331.htm',
    '/info/1111/222.htm?next=foo',
    'https://www.dlut.edu.cn/info/1111/222.htm#anchor',
    'https://www.dlut.edu.cn/%69nfo/123/666.htm',
    '../download/321.pdf',
    'file:///index',
  ])
    assert.equal(articleURL(source, raw), null, raw);
  assert.equal(articleURL(source, '../../info/1001/31716.htm'), row.url);
  assert.equal(articleURL(source, 'http://www.dlut.edu.cn/info/1001/31716.htm'), row.url);
  assert.equal(validateOpen('www', 'http://www.dlut.edu.cn/info/1001/31716.htm'), false);
  assert.equal(validateOpen('missing', row.url), false);
  assert.equal(validateOpen('math', 'https://mp.weixin.qq.com/s/1234567890ABCDEF'), false);
  assert.equal(validateOpen('www', 'https://mp.weixin.qq.com/s/1234567890ABCDEF'), true);
  for (const t of [
    '联系电话 13800000000',
    '志愿者请联系 test@example.edu',
    '<img onerror=alert(1)>',
    '关于学籍注销的说明',
    '关于某某同学的处理决定',
    '过期\u202e通知标题',
  ])
    assert.equal(acceptableTitle(t), false);
  assert.equal(parseList(source, page.replace('学校通知', '统一身份认证'), day).length, 0);
});
test('avoid exposing identifiable reviews, personal financial hardship and travel disclosures', () => {
  for (const title of [
    '关于候选人师德师风审核的公示',
    '关于某某同志为入党积极分子的公示',
    '关于某某 赴境外参加会议公示',
    '关于某某等三人申报的说明',
    '关于学年经济困难生拟认定名单',
    '关于任职的通知',
  ])
    assert.equal(acceptableTitle(title), false);
  for (const title of ['本科生奖学金申请通知', '学生志愿服务报名说明', '关于团组织关系网上转接的说明'])
    assert.equal(acceptableTitle(title), true);
});
test('inert HTML parsing separates article and publication dates, rejects layout ambiguity', () => {
  const raw =
    page +
    '<script>document.write(1)</script><li><a href="info/1001/12345.htm">2027年1月7日报名开始</a></li><li><a href="info/1001/12346.htm" title="新生活动第二期">新生活动</a>2026-02-29</li>';
  assert.deepEqual(parseList(source, raw + page, day), [row]);
  const full =
    '<title>' +
    row.title +
    ' - 校园</title><div id="vsb_content"><p>活动时间为2027年1月8日。</p><p>报名截止时间为2027年1月5日。</p><script>截至2027年1月3日</script></div>';
  assert.deepEqual(detail(row, full, day), { ...row, due: '2027-01-05', checked: day });
  assert.deepEqual(detail(row, full.replace(row.title, '其他内容'), day), row);
  assert.equal(parseList(source, '<title>新布局</title><a>占位</a>', day).length, 0);
});
test('deadline extraction declines ambiguous, historical, partial or incompatible dates', () => {
  for (const t of [
    '报名截至12月30日',
    '申请将于2027年1月3日开始',
    '2026年11月9日前提交申请',
    '报名截止时间为2027年2月29日',
    '报名截止日期调整为2027年1月7日',
    '申请公示截至2027年1月2日',
    '报名截止2027年1月2日。缴费材料提交截止2027年1月3日。',
    '原报名截止2027年1月3日，延期至2027年1月8日',
    '上报截止时间为2029年1月2日',
  ])
    assert.equal(deadlineOf(t, row.date), undefined, t);
  assert.equal(deadlineOf('请在2027年1月3日17:00前提交材料。', row.date), '2027-01-03');
  assert.equal(deadlineOf('申请截止时间：2027年1月3日。', null), undefined);
  assert.equal(deadlineOf('请于2027年1月3日 17：00 前提交申请。', row.date), '2027-01-03');
  assert.equal(
    deadlineOf('活动公布 2027年3月3日。报名截止日期 2027年01月02日。', row.date),
    '2027-01-02',
  );
});
test('snapshot rejects unknown schemas, bad metadata and unapproved links', () => {
  for (const change of [
    { title: '<script>evil</script>' },
    { url: 'https://invalid.example/info/111/432.htm' },
    { date: '2026-02-29' },
    { due: '2025-12-31' },
  ])
    assert.throws(() => checkFeed({ v: 1, channels: { www: batch([{ ...row, ...change }]) } }));
  for (const bad of [
    { v: 2 },
    { v: 1, channels: { bad: batch([row]) } },
    { v: 1, channels: { www: batch([]) } },
    { v: 1, channels: { www: { ...batch([row]), state: ['ok'] } } },
  ])
    assert.throws(() => checkFeed(bad));
  assert.deepEqual(checkFeed(base()), base());
});
function paired() {
  const set = base();
  set.channels.www.rows[0] = { ...row, due: '2027-01-02' };
  set.channels.math = batch([
    {
      ...row,
      url: 'https://math.dlut.edu.cn/info/1001/23331.htm',
      date: '2026-12-28',
      due: '2027-01-03',
    },
  ]);
  return set;
}
test('matching republications merge citations and expose conflicting deadlines', () => {
  const set = paired();
  const merged = collect(set);
  assert.equal(merged.length, 1);
  const [n] = merged;
  assert.equal(n.refs.length, 2);
  assert.equal(n.date, day);
  assert.equal(n.multiple, true);
  assert.equal(n.due, undefined);
  assert.equal(planFor(n, day).date, '');
  set.channels.math.rows[0].date = '2026-09-15';
  assert.equal(collect(set).length, 2);
  const s = base();
  s.channels.www.rows.push({ ...row, url: 'https://www.dlut.edu.cn/info/1001/3344.htm' });
  assert.equal(collect(s).length, 2);
});
test('ordinary words match whole fields, with direct titles ahead of topic-only hits', () => {
  const n = collect(base())[0];
  const talk = { ...n, title: '志愿者招募', topic: '活动讲座' as const };
  const direct = { ...talk, title: '数学讲座报名' };
  const traffic = { ...n, title: '校区交通服务', topic: '校园服务' as const };
  const submit = { ...n, title: '开题报告提交通知', topic: '教务考试' as const };
  const list = [talk, submit, traffic, direct];
  const find = (q: string) => filter(list, { ...initialFilters(), q }, defaults(), day);
  assert.deepEqual(find(' 讲座 '), [direct, talk]);
  assert.deepEqual(find('讲座 数学'), [direct]);
  assert.equal(noticeMatch(talk, '讲座'), 'topic');
  assert.equal(noticeMatch(direct, '讲座'), 'title');
  assert.equal(noticeMatch(talk, source.name), 'source');
  assert.equal(noticeMatch(talk, '招募' + source.name), null);
  assert.deepEqual(find('交通'), [traffic]);
  assert.deepEqual(find('提交'), [submit]);
  assert.deepEqual(find(''), list);
  const due = [
    { ...talk, due: day },
    { ...direct, due: '2026-12-29' },
  ];
  assert.deepEqual(
    filter(due, { ...initialFilters(), q: '讲座', mode: '快截止' }, defaults(), day),
    due,
  );
});

test('filtering respects multi-term search, grade, unit, area and archived status', () => {
  const n = collect(paired())[0],
    xs = [n],
    p = defaults(),
    f = initialFilters();
  assert.equal(
    filter(
      xs,
      { ...f, q: '志愿者 数学', major: '数学', grade: '2024', area: '凌水', host: 'math' },
      p,
      day,
    ).length,
    1,
  );
  assert.equal(filter(xs, { ...f, grade: '2025' }, p, day).length, 0);
  assert.equal(filter(xs, { ...f, area: '全校', host: 'math' }, p, day).length, 0);
  assert.equal(filter(xs, { ...f, mode: '未读' }, mark(p, n, 'read', true), day).length, 0);
  // paired() has two conflicting dates. Check the seven-day boundary on a single source.
  const single = collect(base())[0];
  assert.equal(filter([{ ...single, due: '2027-01-04' }], { ...f, mode: '快截止' }, p, day).length, 1);
  assert.equal(filter([{ ...single, due: '2027-01-05' }], { ...f, mode: '快截止' }, p, day).length, 0);
  assert.equal(filter([{ ...n, due: '2027-01-04' }], { ...f, mode: '快截止' }, p, day).length, 0);
  assert.equal(focusFilter([{ ...n, title: '教职工年度考核安排' }], true, p).length, 0);
  assert.equal(watchSummary(xs, { ...p, follows: ['math'] }, day).unread, 1);
  assert.equal(watchSummary(xs, mark({ ...p, follows: ['math'] }, n, 'read', true), day).unread, 0);
});
test('preserve a trustworthy bookmarked title when a source rolls over, never an obsolete deadline', () => {
  const n = collect(paired())[0],
    p = mark(defaults(), n, 'saved', true);
  const saved = preferences(JSON.parse(JSON.stringify(p)));
  assert.equal(withSaved([n], saved).length, 1);
  const old = withSaved([], saved);
  assert.equal(old.length, 1);
  assert.equal(old[0].archived, true);
  assert.equal(old[0].due, undefined);
  assert.ok(marked(old[0], saved.saved));
  assert.equal(filter(old, initialFilters(), saved, day).length, 0);
  assert.equal(filter(old, { ...initialFilters(), mode: '已收藏' }, saved, day).length, 1);
  assert.equal(preferences({ ...saved, saved: [] }).clips.length, 0);
  assert.equal(
    preferences({ ...saved, clips: [{ ...saved.clips[0], title: '<img onload=error>' }] }).clips.length,
    0,
  );
  assert.equal(mark(saved, n, 'saved', false).clips.length, 0);
  assert.deepEqual(preferences(null), defaults());
  assert.equal(preferences({ auto: 'true' }).auto, false);
});
test('local subscription scope is explicit and contains relevant campuses', () => {
  assert.deepEqual(new Set(subscriptionIds(defaults())), new Set(coreIds));
  for (const faculty of ['future-ai', 'math', 'software']) {
    const ids = subscriptionIds(defaults(), faculty);
    assert.ok(ids.length > coreIds.length);
    if (faculty === 'future-ai') assert.ok(ids.includes('futureschool') && ids.includes('aihub'));
  }
  assert.ok(subscriptionIds({ ...defaults(), follows: ['math'] }).includes('math-ug'));
  assert.equal(preferences({ follows: ['unverified'], topics: ['other'] }).follows.length, 0);
});
test('calendar exports one all-day event with folded UTF-8 lines and safe summary', () => {
  const n = collect(base())[0];
  const file = calendarFile(
    { ...n, title: '年份交接与个人计划'.repeat(12) + '\nATTENDEE:test;other,more' },
    '2026-12-31',
    time,
  );
  assert.ok(file.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!file.includes('\r\nATTENDEE'));
  assert.ok(file.includes('DTEND;VALUE=DATE:20270101'));
  assert.ok(file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  assert.throws(() => calendarFile(n, '2026-02-29', time));
  assert.equal(planFor({ ...n, due: '2026-12-26' }, day).date, '');
  assert.equal(planFor({ ...n, due: day }, day).date, day);
});

test('robots policy blocks disallowed paths, preferences and withdrawals keep the last good data', async () => {
  assert.equal(
    permitted('User-agent: *\nDisallow: /news/\nAllow: /news/items/', '/news/items/page'),
    true,
  );
  assert.equal(permitted('User-agent: *\nDisallow: /news/*/feed$', '/news/x/feed'), false);
  let sent = 0;
  const db = await refresh(base(), {
    ...quick,
    send: async () => {
      sent++;
      return new Response('User-agent: *\nDisallow: /');
    },
  });
  assert.equal(sent, 1);
  assert.equal(db.channels.www.state, 'restricted');
  assert.deepEqual(db.channels.www.rows, [row]);
  assert.deepEqual(combine(base(), freshFeed()), base());
  assert.equal(reconcile([row], [{ ...row, due: day, checked: '2026-12-25' }], day)[0].due, undefined);
  assert.equal(reconcile([row], [{ ...row, due: day, checked: day }], day)[0].due, day);
  assert.equal(
    reconcile([{ ...row, title: '内容已改动' }], [{ ...row, due: day, checked: day }], day)[0].due,
    undefined,
  );
});
test('low-frequency, credential-free reads, only public sources and same-site details', async () => {
  const requests: string[] = [];
  const send: Send = async (url, init) => {
    requests.push(url);
    assert.ok(url.startsWith('https://www.dlut.edu.cn/'));
    assert.equal(init.method, 'GET');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    assert.equal(init.referrerPolicy, 'no-referrer');
    const headers = new Headers(init.headers);
    assert.ok(!headers.has('Cookie') && !headers.has('Authorization'));
    if (url.endsWith('/robots.txt')) return new Response(null, { status: 404 });
    if (url === source.url) return html(page);
    return html(
      '<title>' + row.title + '</title><div id="vsb_content">报名截止时间为2027年1月2日。</div>',
    );
  };
  const out = await refresh(freshFeed(), { ...quick, send, keys: ['www', 'www'] });
  assert.equal(out.channels.www.state, 'ok');
  assert.equal(out.channels.www.rows[0].due, '2027-01-02');
  assert.deepEqual(requests, ['https://www.dlut.edu.cn/robots.txt', source.url, row.url]);
  assert.deepEqual(dueChannels(out, ['www'], time + ttl - 1), []);
  assert.deepEqual(dueChannels(out, ['www'], time + ttl), ['www']);
  await assert.rejects(refresh(out, { ...quick, keys: ['unregistered'], send }));
  assert.equal(requests.length, 3);
});
test('reject network errors, malformed pages, bad content types, redirects and oversized responses', async () => {
  const rejected = [
    () => {
      throw Error('offline');
    },
    () => html(page, 403),
    () => html('页面调整中'),
    () => html('<title>统一身份认证</title>'),
    () => new Response('{}'),
    () => new Response(page, { headers: { 'content-length': '8888888', 'content-type': 'text/html' } }),
    () => html('a'.repeat(1600001)),
    () => Response.redirect('https://example.invalid'),
  ];
  for (const stub of rejected) {
    const db = await refresh(base(), {
      ...quick,
      send: async (u) => (u.endsWith('robots.txt') ? new Response('') : stub()),
    });
    assert.notEqual(db.channels.www.state, 'ok');
    assert.deepEqual(db.channels.www.rows, [row]);
    assert.equal(db.channels.www.seen, iso);
  }
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    refresh(base(), { ...quick, signal: abort.signal, send: async () => html(page) }),
  );
});
test('independent server coalesces concurrent reads and commits an updated snapshot only after persistence', async () => {
  const db = feed();
  const now = Date.parse(stats(db).latest) + 2 * 60 * 1000;
  for (const source of Object.values(db.channels)) {
    source.at = source.seen = new Date(now).toISOString();
    source.state = 'ok';
  }
  const before = structuredClone(db.channels.www);
  db.channels.www.at = db.channels.www.seen = new Date(now - ttl - 2000).toISOString();
  let calls = 0,
    saves = 0;
  const api = service(
    db,
    async (url) => {
      if (url.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /');
      if (url === source.url) {
        calls++;
        return html(page.replaceAll('报名', '活动'));
      }
      throw Error('unexpected request');
    },
    async (next) => {
      assert.ok(next.channels.www.rows.length);
      saves++;
    },
    () => now,
  );
  const pending = api.start();
  assert.equal(pending, api.start());
  assert.equal(api.busy(), true);
  assert.deepEqual(api.read().channels.www.rows, before.rows);
  await pending;
  assert.equal(api.busy(), false);
  assert.equal(api.failure(), false);
  assert.equal(calls, 1);
  assert.equal(saves, 1);
  assert.equal(api.start(), undefined);
  await api.close();
  assert.equal(api.start(), undefined);
});
test('service retains cached description and backs off after a full failure', async () => {
  const db = base();
  let calls = 0;
  const api = service(
    db,
    async () => {
      calls++;
      throw Error('offline');
    },
    async () => assert.fail(),
    () => time + 2 * ttl,
  );
  await api.start();
  assert.equal(api.failure(), true);
  assert.deepEqual(api.read(), db);
  const old = calls;
  await api.start();
  assert.equal(calls, old);
  await api.close();
});

test('an explicitly configured shared endpoint receives one anonymous GET and no user fields', async () => {
  const origin = 'https://notices.example.dlut.edu.cn';
  for (const bad of [
    'http://localhost:18262',
    'https://x.dlut.edu.cn.evil.invalid',
    'https://x.dlut.edu.cn/',
    'https://a@b.dlut.edu.cn',
    'https://x.dlut.edu.cn?sid=test',
    'https://x.dlut.edu.cn:8000',
  ])
    assert.throws(() => endpoint(bad));
  const signal = new AbortController().signal;
  let requests = 0;
  const db = base();
  db.channels.www.at = db.channels.www.seen = '2020-01-01T00:00:00.000Z';
  const value = await readPublished(
    origin,
    freshFeed(),
    async (url, init) => {
      requests++;
      assert.equal(url, origin + '/notices/feed.json');
      assert.equal(init.method, 'GET');
      assert.equal(init.body, undefined);
      assert.equal(init.redirect, 'error');
      assert.equal(init.credentials, 'omit');
      assert.equal(init.referrerPolicy, 'no-referrer');
      assert.deepEqual(init.headers, { Accept: 'application/json' });
      return Response.json(db, { headers: { 'X-Notice-Refreshing': '1' } });
    },
    signal,
  );
  assert.equal(requests, 1);
  assert.deepEqual(value.feed, db);
  assert.equal(value.refreshing, true);
  for (const bad of [
    Response.json({ v: 1, channels: {} }),
    new Response('<html>login</html>'),
    Response.json(db, { headers: { 'Content-Length': '18000000' } }),
    Response.redirect('https://invalid.invalid'),
  ])
    await assert.rejects(readPublished(origin, db, async () => bad, signal));
  const offline = new AbortController();
  offline.abort();
  await assert.rejects(readPublished(origin, db, async () => assert.fail(), offline.signal));
});
