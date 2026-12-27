import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSeed } from '../src';
import {
  checkTargets,
  compareFacts,
  extract,
  extractMcm,
  indexRows,
  pages,
  readPublic,
} from '../scripts/public-pages';

// Minimal constructed markup with no school login, links from mail or live requests.
const sample =
  '<title>2027年美国大学生数学建模竞赛</title>' +
  '<p>来源：创新创业学院　时间：2026-12-01</p>' +
  '<div id="vsb_content_2"><p>凌水校区和盘锦校区报名通知如下（开发区校区另行通知）</p>' +
  '<p>报名时间：2026年12月1日——<em>2026年12月31日</em>。</p>' +
  '<p>交费截止时间2026年12月31日</p></div>';
const item = '<li><a href="../info/1020/17247.htm">测试报名通知</a><span>2026-12-01</span></li>';
test('公开数据核对仅使用固定地址，不向外发送个人记录或跟随登录跳转', async () => {
  const seed = loadSeed();
  checkTargets(seed);
  const row = seed.sources.find((s) => s.id === 'calendar')!;
  row.url = 'https://www.dlut.edu.cn/another.htm';
  assert.throws(() => checkTargets(seed), /不再匹配/);
  let requests = 0;
  await assert.rejects(
    readPublic('idut', async (url, options) => {
      requests++;
      assert.equal(url, pages.idut[0]);
      assert.equal(options?.credentials, 'omit');
      assert.equal(options?.redirect, 'manual');
      assert.equal(options?.referrerPolicy, 'no-referrer');
      assert(!new Headers(options?.headers).has('Authorization'));
      assert(!new Headers(options?.headers).has('cookie'));
      return new Response('', { status: 302, headers: { location: 'https://example.org/' } });
    }),
    /HTTP 302/,
  );
  assert.equal(requests, 1);
  await assert.rejects(
    readPublic('mcm27', async () => new Response('text')),
    /HTML/,
  );
  await assert.rejects(
    readPublic(
      'teach',
      async () =>
        new Response('x', { headers: { 'content-type': 'text/html', 'content-length': '9000000' } }),
    ),
    /HTML/,
  );
  await assert.rejects(
    readPublic('portal' as never, async () => {
      throw Error('unexpected request');
    }),
    /核对清单/,
  );
  const r = await readPublic(
    'mcm27',
    async () => new Response(sample, { headers: { 'content-type': 'text/html; charset=UTF-8' } }),
  );
  assert.equal(r.html, sample);
  assert.equal(r.sha256.length, 64);
});
test('公开竞赛列表只提取校方文章地址和列表日期，不访问外链，不把公示当报名', () => {
  const fake = item.replace('17247', '34567').replace('测试报名通知', '选拔赛结果公示');
  const r = indexRows(
    [
      item,
      item,
      fake,
      item.replace('../info', 'https://other.example/info'),
      item.replace('17247.htm', '1111.htm?test=1'),
      item.replace('17247', '12').replace('12-01', '02-30'),
      '<script>' + item.replace('17247', '99') + '</script>',
    ].join(''),
  );
  assert.deepEqual(r, [
    { url: pages.mcm27[0], listedOn: '2026-12-01', category: '参赛线索' },
    {
      url: 'https://chuangxin.dlut.edu.cn/info/1020/34567.htm',
      listedOn: '2026-12-01',
      category: '结果或报道',
    },
  ]);
  assert.equal(
    extract('idut', '<title>登录</title><script>我的课表</script>').checks.timetableIntroduction,
    false,
  );
});
test('美赛对照分别核对报名和交费，日期变化只报告差异，不修改种子', () => {
  const seed = loadSeed(),
    initial = JSON.stringify(seed);
  const facts = extractMcm(sample),
    list = indexRows(item);
  assert(Object.values(compareFacts(seed, facts, list)).every(Boolean));
  const changed = extractMcm(
    sample.replace('交费截止时间2026年12月31日', '缴费截止时间：2026年12月29日'),
  );
  const compare = compareFacts(seed, changed, list);
  assert(compare.register && !compare.pay);
  assert.equal(changed.paymentEnd, '2026-12-29');
  assert.equal(JSON.stringify(seed), initial);
});
test('不明确的美赛时刻、改期、重复字段、错误日期、页面改版均要求复核', () => {
  const seed = loadSeed();
  for (const invalid of [
    sample.replace('31日</em>', '31日 16:00</em>'),
    sample.replace('31日</p>', '31日18:00</p>'),
    sample.replace('31日</em>', '32日</em>'),
    sample.replace('开发区校区另行通知', '待定'),
    sample.replace('</div>', '<p>更正</p></div>'),
    sample.replace('</div>', '<p>交费截止时间2026年12月28日</p></div>'),
    sample.replace('vsb_content_2', 'new-template'),
    sample.replace('时间：2026-12-01', '时间：2026-12-07'),
  ])
    assert(Object.values(compareFacts(seed, extractMcm(invalid), indexRows(item))).includes(false));
});
