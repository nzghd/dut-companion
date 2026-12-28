// No network, git checkout or npm installation is required for verification.
// Recreate the historical comparison only on the machine that holds the retired source tree.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const file = 'docs/evidence/independence.json';
const retired = '.work/history-1.0.0/retired/';
const raw = (name) => readFileSync(name, 'utf8').replace(/\r\n/g, '\n');
const json = (name) => JSON.parse(raw(name));
const hash = (name) => createHash('sha256').update(readFileSync(name)).digest('hex');
const map = {
  'packages/domain/src/search.ts': ['packages/domain/src/catalog.ts'],
  'packages/domain/src/learnx/query.ts': ['packages/domain/src/terms.ts'],
  'packages/domain/src/learnx/highlight.ts': ['packages/domain/src/mark.ts'],
  'packages/domain/src/learnx/text.ts': ['packages/domain/src/mark.ts'],
  'packages/content/src/diff.ts': ['packages/content/src/changes.ts'],
  'apps/mobile/src/beijing.ts': ['packages/domain/src/reminderTime.ts'],
  'apps/mobile/src/materials/filename.ts': ['apps/mobile/src/materials/fileLabel.ts'],
  'apps/mobile/src/materials/NativePdf.ios.tsx': [
    'apps/mobile/src/materials/StudyPage.ios.tsx',
    'apps/mobile/src/materials/StudyPage.tsx',
    'apps/mobile/src/materials/pageProps.ts',
  ],
  'apps/mobile/modules/card-preview/ios/DutPdfModule.swift': [
    'apps/mobile/modules/card-preview/ios/StudyPageModule.swift',
    'apps/mobile/modules/card-preview/ios/StudyPage.podspec',
    'apps/mobile/modules/card-preview/expo-module.config.json',
  ],
};
const roots = [
  'scripts/reader',
  'packages/domain/src',
  'packages/content/src',
  'apps/mobile/src',
  'apps/mobile/plugins',
  'apps/mobile/modules/card-preview/android/src',
  'apps/mobile/modules/card-preview/ios',
];
function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const name = dir + '/' + item.name;
    if (name === 'apps/mobile/modules/card-preview/android/src/main/assets/dut-reader.js') return []; // built entirely from checked sources and dependencies
    assert(!item.isSymbolicLink(), name);
    return item.isDirectory()
      ? sources(name)
      : /\.(?:tsx?|m?js|swift|kt|java|podspec)$/.test(name)
        ? [name]
        : [];
  });
}

const writing = process.argv.includes('--write');
const previous = writing
  ? json(retired + 'docs/evidence/learnx-usage.json').rows
  : json(file).replacements;
assert.equal(previous.length, 9);
const blocked = new Set();
const replacements = Object.keys(map).map((local) => {
  const row = previous.find((entry) => entry.local === local);
  assert(row, 'Missing historical row for ' + local);
  const { localSha256, upstreamSha256 } = row;
  for (const digest of [localSha256, upstreamSha256]) {
    assert.match(digest, /^[0-9a-f]{64}$/);
    blocked.add(digest);
  }
  assert(!existsSync(local), 'Retired path still present: ' + local);
  if (writing) assert.equal(hash(retired + local), localSha256);
  return { local, localSha256, upstreamSha256, replacedBy: map[local] };
});
for (const removed of [
  'third_party/learnx',
  'apps/mobile/modules/card-preview/ios/DutCardPdf.podspec',
  'packages/domain/src/learnx',
]) {
  assert(!existsSync(removed), removed);
}

const appFiles = [
  ...new Set([
    ...roots.flatMap(sources),
    'apps/mobile/index.ts',
    'apps/mobile/app.json',
    'apps/mobile/modules/card-preview/expo-module.config.json',
    'apps/mobile/modules/card-preview/android/build.gradle',
    'apps/mobile/src/licenses.json',
    ...['.', 'apps/mobile', 'packages/content', 'packages/domain'].map((dir) =>
      path.posix.join(dir, 'package.json'),
    ),
    'pnpm-lock.yaml',
  ]),
].sort();
const banned = /learnx|robertying|Rui Ying|b512f818|thu-learn-lib|My大工|mydut|清华大学信息化技术中心/i;
for (const name of appFiles) {
  assert(!blocked.has(hash(name)), 'Retired file digest: ' + name);
  assert(!banned.test(name) && !banned.test(raw(name)), 'Unexpected upstream marker: ' + name);
}
assert.deepEqual(json('apps/mobile/modules/card-preview/expo-module.config.json').apple.modules, [
  'StudyPageModule',
  'PolicyReaderModule',
]);
const notices = json('apps/mobile/src/licenses.json');
for (const dep of ['expo', 'react', 'react-native', 'lucide-react-native']) {
  assert(
    notices.some((item) => item.name === dep && item.text.length > 100),
    dep,
  );
}
assert(notices.find((item) => item.name === 'lucide-react-native').text.includes('Cole Bemis'));
const newFiles = [...new Set(Object.values(map).flat())].sort();
const contract = 'packages/domain/test/search-contract.json';
assert.equal(json(contract).responses.length, 267);
assert.equal(json(contract).first.length, 120);

// Exact lexical overlap is a limited diagnostic, not a legal or authorship determination.
// Compare every replacement against all retired implementation files, across paths.
const windowSize = 32;
function tokens(f) {
  const text = raw(f).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ');
  return text.match(/[a-zA-Z0-9_$]+|[^\s]/gu) ?? [];
}
function windows(f, visit) {
  const words = tokens(f);
  for (let i = windowSize; i <= words.length; i++)
    visit(words.slice(i - windowSize, i).join('\0'), i - windowSize);
}
let common = 0;
let overlap = {};
if (writing) {
  const old = new Set();
  for (const name of Object.keys(map)) windows(retired + name, (k) => old.add(k));
  for (const name of newFiles)
    windows(name, (k, start) => {
      if (old.has(k)) {
        common++;
        (overlap[name] ??= []).push(start);
      }
    });
} else {
  const stored = json(file).comparison;
  common = stored.sameWindows;
  overlap = stored.startsByFile;
}
assert.equal(common, Object.values(overlap).flat().length);
for (const [fileName, starts] of Object.entries(overlap)) {
  assert.equal(fileName, 'packages/domain/src/catalog.ts');
  const words = tokens(fileName);
  const at = words.indexOf('SearchHit');
  const last = words.indexOf('}', at);
  assert(
    starts.every((pos) => pos >= at - 4 && pos + windowSize <= last + 4),
    'Review any overlap outside the public SearchHit declaration',
  );
}
const report = {
  release: json('apps/mobile/app.json').expo.version,
  replacements,
  implemented: Object.fromEntries(newFiles.map((n) => [n, hash(n)])),
  comparison: { tokensPerWindow: windowSize, sameWindows: common, startsByFile: overlap },
  appFiles: appFiles.length,
  applicationNotices: notices.length,
  contractSha256: hash(contract),
  checkedDigests: blocked.size,
};
if (writing) writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
else assert.deepEqual(report, json(file));
console.log({
  retired: replacements.length,
  filesChecked: appFiles.length,
  replacements: newFiles.length,
  activeNotices: notices.length,
  sameTokenWindows: common,
});
