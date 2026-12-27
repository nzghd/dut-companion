import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../../content/dut-campus.seed.json';
import {
  type Seed,
  addDays,
  approvedUrl,
  beijingDate,
  browserMode,
  calendarAt,
  daysBetween,
  isDate,
  mondayIndex,
  period7,
} from '../src';

const seed = raw as Seed;

test('A07 · 六个验收日、所有学期和假期的包含边界，范围外不外推', () => {
  for (const [ymd, term, week] of [
    ['2026-08-31', 1, 1],
    ['2026-12-27', 1, 17],
    ['2026-12-28', 1, 18],
    ['2027-01-10', 1, 19],
    ['2027-02-22', 2, 1],
    ['2027-06-20', 2, 17],
    ['2027-06-21', 3, 1],
    ['2027-07-18', 3, 4],
  ] as const) {
    const actual = calendarAt(seed, ymd);
    assert.equal(actual.term, term, ymd);
    assert.equal(actual.week, week, ymd);
    assert.match(actual.label, new RegExp(`第 ${week} 周`));
  }
  for (const ymd of ['2027-01-11', '2027-02-21']) {
    assert.deepEqual(calendarAt(seed, ymd), { label: '寒假' });
  }
  for (const ymd of ['2026-08-30', '2027-07-19', '2028-01-01', '2026-02-29', '2026-11-31']) {
    assert.deepEqual(calendarAt(seed, ymd), { label: '校历待更新' });
  }
  const withBreak = structuredClone(seed);
  withBreak.calendar.breaks.push({ name: '假期优先测试', from: '2026-12-27', through: '2026-12-27' });
  assert.deepEqual(calendarAt(withBreak, '2026-12-27'), { label: '假期优先测试' });
});

test('A07 · 校历按周一开始，闰日和跨年算自然日差，拒绝无效输入', () => {
  assert.equal(mondayIndex('2026-12-27'), 6);
  assert.equal(mondayIndex('2026-12-28'), 0);
  assert.equal(daysBetween('2026-08-31', '2026-12-27'), 118);
  assert.equal(daysBetween('2026-12-27', '2027-01-01'), 5);
  assert.equal(daysBetween('2028-03-01', '2028-02-28'), -2);
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  for (const invalid of [
    '2026-13-01',
    '2026-04-31',
    '2100-02-29',
    '2026-9-1',
    '2027-01-01T00:00:00Z',
  ]) {
    assert.equal(isDate(invalid), false);
    assert.throws(() => addDays(invalid, 1), RangeError);
  }
  assert.throws(() => addDays('2026-12-31', 0.1), RangeError);
});

test('A05、A07 · 缺少 Intl.formatToParts 的移动运行时仍可判断当代北京时间', (t) => {
  const moments = [Date.parse('2026-12-31T15:59:59.999Z'), Date.parse('2026-12-31T16:00:00.000Z')];
  const expected = ['2026-12-31', '2027-01-01'];
  assert.deepEqual(moments.map(beijingDate), expected);
  t.mock.method(Intl.DateTimeFormat.prototype, 'formatToParts', () => {
    throw new Error('unsupported');
  });
  assert.deepEqual(moments.map(beijingDate), expected);
  assert.throws(() => beijingDate(Number.NaN), RangeError);
});

test('A08 · 仅返回所选校区第 7 节的原始时间段，未选保持空', () => {
  assert.deepEqual(period7(seed, 'lingshui'), ['15:35', '16:20']);
  assert.deepEqual(period7(seed, 'kaifaqu'), ['15:10', '15:55']);
  assert.deepEqual(period7(seed, 'panjin'), ['15:20', '16:05']);
  assert.equal(period7(seed, 'unknown'), null);
});

test('A11 · 23 个地址按所属类别准入，门户与 WebVPN 不接受面板覆盖，受限业务强制外部', () => {
  const publicPage = seed.sources.find((s) => s.id === 'welcome')!;
  for (const s of seed.sources) {
    assert.equal(approvedUrl(s.url, s.kind), true, s.id);
    assert.equal(approvedUrl(s.url, s.kind === 'official' ? 'community' : 'official'), false, s.id);
    if (s.evidence === 'officialReference') {
      assert.ok(s.referenceUrl && approvedUrl(s.referenceUrl, 'official'));
      assert.equal(browserMode({ ...s, openMode: 'browserSheet' }), 'systemBrowser');
    }
  }
  assert.equal(browserMode(publicPage), 'browserSheet');
  assert.equal(browserMode({ ...publicPage, openMode: 'systemBrowser' }), 'systemBrowser');
  for (const url of [
    'https://portal.dlut.edu.cn/',
    'https://webvpn.dlut.edu.cn/',
    'https://yx.dlut.edu.cn/login',
    'https://yx.dlut.edu.cn/pay/index.html',
    'https://yx.dlut.edu.cn/sso',
    'https://yx.dlut.edu.cn/%6Cogin/',
  ]) {
    assert.equal(browserMode({ ...publicPage, url }), 'systemBrowser');
  }
});

test('A11 · 异常链接在调用浏览器前拦截，拒绝信息不附带输入链接', () => {
  const source = seed.sources[0];
  for (const url of [
    'http://www.dlut.edu.cn/',
    'javascript:example',
    'file:///example',
    'https://other.test/',
    'https://sub.www.dlut.edu.cn/',
    'https://www.dlut.edu.cn.other.test/',
    'https://www.dlut.edu.cn:444/',
    'https://name:example@www.dlut.edu.cn/',
    'https://@www.dlut.edu.cn/',
    'https://www.dlut.edu.cn/?key=example',
    'https://www.dlut.edu.cn/#example',
    'https://www.dlut.edu.cn/\n',
    'https://www.dlut.edu.cn/%0D',
    'https://github.com/other/test',
    'https://www.dlut.edu.cn/invalid%ZZ',
  ]) {
    assert.equal(approvedUrl(url), false);
    assert.throws(() => browserMode({ ...source, url }), { message: '未审核的链接，已阻止打开' });
  }
  assert.equal(approvedUrl('https://www.dlut.edu.cn:443/'), true);
});
