// Run with node --import tsx. No web requests. Build an offline explainer from reviewed facts.
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { loadSeed } = require('../packages/content/src/index.ts');
const {
  calendarAt,
  period7,
  applicability,
  deadlinesFor,
  taskKey,
} = require('../packages/domain/src/index.ts');
const { pages } = require('../packages/content/scripts/public-pages.ts');
const verified = require('../docs/evidence/official/verified.json');
const seed = loadSeed();
execFileSync(process.execPath, ['--import', 'tsx', 'packages/content/scripts/official.ts'], {
  windowsHide: true,
  stdio: 'inherit',
});
const notice = seed.sources.find((x) => x.id === 'mcm27');
const tasks = deadlinesFor(seed, notice.id);
const campuses = ['lingshui', 'panjin', 'kaifaqu', 'unknown'];
const dates = [
  '2026-12-27',
  '2026-12-28',
  '2026-12-31',
  '2027-01-01',
  '2027-01-11',
  '2027-02-22',
  '2027-06-21',
  '2028-01-01',
];
assert.equal(tasks.length, 2);
assert.equal(verified.facts.registerEnd, verified.facts.paymentEnd);
assert.equal(notice.url, pages.mcm27[0]);
assert.equal(notice.checkedAt, seed.asOf);
const data = {
  campuses: campuses.map((id) => [id, seed.campusLabels[id]]),
  dates,
  actions: tasks.map((x) => ({
    key: taskKey(x.sourceId, x.id),
    title: x.title.split(' · ').at(-1),
    due: x.deadlineDate,
  })),
  rules: Object.fromEntries(
    campuses.map((campus) => [
      campus,
      Object.fromEntries(
        dates.map((day) => {
          const checks = tasks.map((t) =>
            applicability(notice, { campus, faculty: null, cohort: null }, day, t),
          );
          assert.deepEqual(checks[0], checks[1], 'Update UI for differing eligibility rules');
          return [
            day,
            {
              message: checks[0].label,
              add: checks[0].eligible,
              past: checks[0].expired,
              calendar: calendarAt(seed, day).label,
              example: period7(seed, campus)?.join(' – ') || '请先选择校区',
            },
          ];
        }),
      ),
    ]),
  ),
};
const read = (f) => fs.readFileSync(f, 'utf8');
const code =
  'const example = ' +
  JSON.stringify(data).replaceAll('<', '\\u003c') +
  ';\n' +
  read('scripts/guide-ui.js').replace(/\r\n/g, '\n');
assert(!/<\/script/i.test(code));
const replacement = {
  SCRIPT: code,
  DIGEST: createHash('sha256').update(code).digest('base64'),
  BAY: fs.readFileSync('apps/mobile/assets/bay-light.png').toString('base64'),
  NOTICE: notice.url,
  OFFICIAL: pages.idut[0],
  CALENDAR: pages.calendar[0],
  LIST: pages.competitions[0],
  ASOF: seed.asOf,
  CHECKS: verified.markerMatches,
  TOTAL: verified.listing.length,
  PENDING: verified.newListingLinks,
  COMPARED: Object.keys(verified.compare).length,
  YEAR: notice.eventYear,
  PUBLISHED: notice.publishedOn,
  DUE: verified.facts.registerEnd,
};
const page = read('scripts/guide.template.html').replace(/%%([A-Z]+)%%/g, (_, key) => {
  assert(Object.hasOwn(replacement, key), key);
  return replacement[key];
});
assert(!page.includes('%%') && page.includes(code));
const target = 'docs/数据如何接入.html';
if (process.argv.includes('--check'))
  assert.equal(read(target).replace(/\r\n/g, '\n'), page.replace(/\r\n/g, '\n'));
else fs.writeFileSync(target, page);
console.log(target, campuses.length * dates.length, 'campus/date combinations');
