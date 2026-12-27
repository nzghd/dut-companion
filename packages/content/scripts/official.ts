// This command is never imported by the app. No account state or network cache is used.
import assert from 'node:assert/strict';
import { addDays, isDate } from '@dut/domain';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { loadSeed } from '../src';
import { seedPath } from './report';
import {
  checkTargets,
  digest,
  extract,
  pageIds,
  pages,
  readPublic,
  compareFacts,
  type PageId,
} from './public-pages';

const seed = loadSeed();
checkTargets(seed);
const seedHash = () => digest(readFileSync(seedPath));
const hash = seedHash();
type Result = {
  id: PageId;
  url: string;
  status: number | null;
  sha256: string | null;
  checks: Record<string, boolean>;
  review: string[];
};
const memo = 'docs/evidence/official/verified.json';
async function online() {
  const records: Result[] = [];
  let facts: ReturnType<typeof extract>['facts'] = null;
  let listing: ReturnType<typeof extract>['listing'] = null;
  const began = new Date().toISOString();
  for (const id of pageIds) {
    const [url] = pages[id];
    let row: Result;
    try {
      const { html, httpStatus, sha256 } = await readPublic(id);
      const data = extract(id, html);
      if (id === 'mcm27') facts = data.facts;
      if (id === 'competitions') listing = data.listing;
      row = {
        id,
        url,
        status: httpStatus,
        sha256,
        checks: data.checks,
        review: Object.keys(data.checks).filter((k) => !data.checks[k]),
      };
    } catch (err) {
      const tag =
        err instanceof Error && err.message.startsWith('未取得原地址 HTML')
          ? err.message
          : err instanceof Error && err.name === 'TimeoutError'
            ? '请求超时'
            : '连接或页面格式异常';
      row = { id, url, status: null, sha256: null, checks: {}, review: [tag] };
    }
    records.push(row);
    console.log(
      id,
      row.status ?? '—',
      row.review.length ? '待复核 ' + row.review.join('、') : '页面标识通过',
    );
    if (id !== pageIds.at(-1)) await delay(1000);
  }
  const compare = compareFacts(seed, facts, listing);
  if (hash !== seedHash()) throw Error('核查期间种子已变，停止');
  const known = new Set(seed.sources.map((s) => s.url));
  const report = {
    version: 1,
    began,
    finished: new Date().toISOString(),
    seedSha256: hash,
    scope:
      '仅核对已登记的公开网页、标题或指定字段。门户和 WebVPN 只检查校方出处。未读取个人数据，未更新内容包。',
    calendarScope: '只核对学年和两组学期标题。具体周次、节次和调休须人工对照图表。',
    checked: records.length,
    returnedHtml: records.filter((r) => r.status === 200).length,
    markerMatches: records.filter((r) => !r.review.length).length,
    records,
    referencesOnly: seed.sources
      .filter((s) => s.kind === 'official' && s.evidence === 'officialReference')
      .map((s) => s.id),
    communityNotRequested: seed.sources.filter((s) => s.kind === 'community').map((s) => s.id),
    listing,
    newListingLinks: (listing ?? []).filter((row) => !known.has(row.url)).length,
    listingScope:
      '竞赛专栏当前首屏列表中的公开链接，分类为初筛。列表日期不是报名截止日。未打开其他候选文章，不自动发布。',
    facts,
    compare,
  };
  mkdirSync('.work/official-sources', { recursive: true });
  const name = '.work/official-sources/review-' + report.finished.replace(/\D/g, '') + '.json';
  writeFileSync(name, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(
    name,
    report.returnedHtml,
    'HTML',
    report.markerMatches,
    'markers',
    report.newListingLinks,
    'new links to review',
  );
  console.log(facts, compare);
  if (report.markerMatches !== records.length || Object.values(compare).includes(false))
    process.exitCode = 1;
}

function verify() {
  const r = JSON.parse(readFileSync(memo, 'utf8')) as AwaitedReport;
  if (
    r.version !== 1 ||
    hash !== r.seedSha256 ||
    r.checked !== pageIds.length ||
    r.records.length !== r.checked
  )
    throw Error('原种子或核对范围变化，请重新核对，不能沿用上次结果');
  for (const [i, row] of r.records.entries()) {
    if (
      row.id !== pageIds[i] ||
      row.url !== pages[row.id][0] ||
      row.status !== 200 ||
      typeof row.sha256 !== 'string' ||
      !/^[0-9a-f]{64}$/.test(row.sha256) ||
      row.checks.title !== true ||
      row.review.length ||
      Object.values(row.checks).some((x) => x !== true)
    )
      throw Error(row.id + ' 有待复核项');
  }
  assert.deepEqual(r.referencesOnly, ['portal', 'webvpn']);
  assert.deepEqual(
    r.communityNotRequested,
    seed.sources.filter((s) => s.kind === 'community').map((s) => s.id),
  );
  const proof = (id: PageId) => r.records.find((row) => row.id === id)!.checks;
  assert(proof('calendar').term1 && proof('calendar').term23 && proof('idut').timetableIntroduction);
  assert(
    proof('serviceReference')['portal.dlut.edu.cn'] && proof('serviceReference')['webvpn.dlut.edu.cn'],
  );
  assert(proof('competitions').noticeLinked);
  const seen = new Set<string>();
  for (const row of r.listing ?? []) {
    assert(/^https:\/\/chuangxin\.dlut\.edu\.cn\/info\/\d{1,8}\/\d{1,10}\.htm$/.test(row.url));
    assert(isDate(row.listedOn) && !seen.has(row.url));
    seen.add(row.url);
  }
  for (const source of seed.sources) seen.delete(source.url);
  assert.equal(seen.size, r.newListingLinks);
  // Facts read visually from both public timetable images. Not an OCR claim.
  const calendar = JSON.parse(readFileSync('docs/evidence/official/calendar-review.json', 'utf8'));
  assert.equal(calendar.source, pages.calendar[0]);
  assert.equal(calendar.academicYear, seed.calendar.academicYear);
  const windows = seed.calendar.windows;
  assert.deepEqual(
    calendar.week1Mondays,
    windows.map((w) => w.week1Monday),
  );
  const winter = seed.calendar.breaks.find((b) => b.name === '寒假')!;
  assert.deepEqual(calendar.winter, [winter.from, winter.through]);
  assert.equal(addDays(windows[0].through, 1), winter.from);
  assert.equal(addDays(winter.through, 1), windows[1].week1Monday);
  assert.equal(addDays(windows[1].through, 1), windows[2].week1Monday);
  assert.equal(addDays(windows[2].through, 1), calendar.summerStarts);
  assert.deepEqual(calendar.seventhPeriod, seed.calendar.period7Example);
  const compare = compareFacts(seed, r.facts, r.listing);
  if (JSON.stringify(compare) !== JSON.stringify(r.compare) || Object.values(compare).includes(false))
    throw Error('竞赛字段对照不一致');
  if (r.checked !== r.markerMatches || r.checked !== r.returnedHtml) throw Error('页面对照计数不一致');
  console.log(
    '离线复查通过。现场核对时间',
    r.finished,
    '页面数',
    r.checked,
    '竞赛对照',
    Object.keys(compare).length,
    '项。本次没有联网。',
  );
}
type AwaitedReport = {
  version: number;
  seedSha256: string;
  checked: number;
  records: Result[];
  markerMatches: number;
  returnedHtml: number;
  finished: string;
  referencesOnly: string[];
  communityNotRequested: string[];
  newListingLinks: number;
  compare: ReturnType<typeof compareFacts>;
  facts: ReturnType<typeof extract>['facts'];
  listing: ReturnType<typeof extract>['listing'];
};
const args = process.argv.slice(2);
if (args.length === 0) verify();
else if (args.length === 1 && args[0] === '--online')
  online().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
else throw Error('只支持不带参数复查存档，或使用 --online 只读联网核验');
