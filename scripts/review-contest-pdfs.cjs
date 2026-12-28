// Local-only, optional GPU-free test for the uploaded editions. Inputs are never copied.
// Run after "pnpm reader:build". No PDF, file name, title or recognized text is logged.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { readPolicy, summaryFor } = require('../apps/mobile/src/competitions/policy.ts');
const {
  defaults,
  MAX_PDF,
  savePolicy,
  validatePreferences,
} = require('../apps/mobile/src/competitions/model.ts');
const { schoolLinks } = require('../apps/mobile/src/competitions/school.ts');
const { all, phase, updated } = require('../apps/mobile/src/competitions/catalogue.ts');
const date = '2026-12-28';
function count(policy, certificate = '') {
  const matched = summaryFor(policy, certificate);
  const races = all.filter((row) => matched.ids.has('contest:' + row.id));
  const school = new Set(matched.rows.flatMap((r) => schoolLinks(r).map((x) => x.source.id)));
  const total = (label) => races.filter((c) => phase(c, date) === label).length;
  return {
    entries: matched.rows.length,
    byName: matched.distinct,
    records: matched.ids.size,
    schoolReferences: school.size,
    signupCandidates: total('报名候选'),
    restricted: total('需晋级'),
    closed: total('已截止'),
    mcmCampusNotice: matched.ids.has('source:mcm27'),
  };
}
async function run() {
  const paths = process.argv.slice(2);
  if (paths.length !== 3) throw Error('args');
  const reader = fs.readFileSync('apps/mobile/public/dut-reader.js', 'utf8');
  const browser = await chromium.launch({
    args: ['--disable-background-networking', '--disable-breakpad', '--disable-crash-reporter'],
  });
  try {
    const context = await browser.newContext({ offline: true });
    let externalRequests = 0;
    context.on('request', (r) => {
      if (/^https?:/.test(r.url())) externalRequests++;
    });
    const page = await context.newPage();
    await page.evaluate((src) => {
      window.reader = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
    }, reader);
    const results = [];
    for (const [index, file] of paths.entries()) {
      const stat = fs.statSync(file);
      assert(stat.isFile() && stat.size <= MAX_PDF);
      const result = await page.evaluate(
        (src) =>
          new Promise((resolve) => {
            const w = new Worker(window.reader);
            const finish = (payload) => {
              w.terminate();
              clearTimeout(timer);
              resolve(payload);
            };
            const timer = setTimeout(() => finish(null), 360000);
            w.onmessage = ({ data }) => {
              if (data.type !== 'progress') finish(data);
            };
            w.onerror = () => finish(null);
            w.postMessage(src);
          }),
        fs.readFileSync(file).toString('base64'),
      );
      assert.equal(result?.type, 'result');
      if (index === 1) {
        assert.throws(() => readPolicy(result.pages), /期刊目录/);
        results.push({ pages: result.pages.length, rejectedAsJournal: true });
        continue;
      }
      const draft = readPolicy(result.pages);
      const [list] = validatePreferences({ ...defaults(), active: draft.id, lists: [draft] }).lists;
      const original = savePolicy(defaults(), draft, '');
      assert.deepEqual(savePolicy(original, { ...draft, id: 'repeat' }, ''), original);
      const summary = { kind: list.kind, pages: list.pages, scanPages: list.scans, all: count(list) };
      assert.equal(summary.all.byName, 3);
      assert.equal(summary.all.records, 14);
      assert.equal(summary.all.mcmCampusNotice, true);
      if (index === 0) {
        assert.equal(list.kind, 'ai24');
        for (const [section, n] of Object.entries({ 1.1: 38, 1.2: 10, 2.1: 40, 2.2: 14 })) {
          const rows = list.rows.filter((r) => r.section?.startsWith('表 ' + section + ' '));
          assert.equal(rows.length, n);
          assert.deepEqual(
            rows.map((r) => r.number).sort((a, b) => a - b),
            Array.from({ length: n }, (_, i) => i + 1),
          );
        }
        summary.through20251025 = count(list, '2025-10-25');
        summary.from20251026 = count(list, '2025-10-26');
        assert.equal(summary.through20251025.entries, 48);
        assert.equal(summary.from20251026.entries, 54);
        assert.equal(summary.through20251025.records, 2);
        assert.equal(summary.from20251026.records, 14);
      } else {
        assert.equal(list.kind, 'math24');
        assert.equal(list.scans, 10);
        summary.inBody = list.rows.filter((r) => r.section?.startsWith('正文')).length;
        summary.inAnnex = list.rows.filter((r) => r.section?.startsWith('附件 2')).length;
        assert.equal(summary.inBody, 6);
        assert.equal(summary.inAnnex, 26);
        assert(list.rows.some((r) => r.page === 10 && r.title.includes('MCM/ICM')));
      }
      results.push(summary);
    }
    assert.equal(externalRequests, 0);
    console.log(
      JSON.stringify(
        {
          version: require('../package.json').version,
          catalogue: updated,
          evaluatedOn: date,
          externalRequests,
          results,
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(
    error.message === 'args'
      ? '请依次提供人工智能细则、期刊目录和数学细则的本地 PDF 路径。'
      : '本机样本未通过。请核对版本、输入次序、浏览器和离线识别组件。',
  );
  process.exitCode = 1;
});
