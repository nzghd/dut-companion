import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const target = process.argv[2] ?? 'release';
assert.ok(['release', 'benchmark', 'clock'].includes(target));
const map = JSON.parse(
  readFileSync(
    'apps/mobile/android/app/build/generated/sourcemaps/react/release/index.android.bundle.map',
    'utf8',
  ),
);
const names = map.sources.map((x) => x.replaceAll('\\', '/'));
const expected = target === 'release' ? 'index.ts' : 'test/' + target + '.tsx';
const appNames = names
  .filter((x) => x.includes('apps/mobile/') && !x.includes('node_modules/'))
  .map((x) => x.split('apps/mobile/').pop());
// Do not regress to loading the entire icon package at startup.
const icons = names.filter((x) => x.includes('/lucide-react-native/dist/esm/icons/'));
assert(icons.length > 0 && icons.length < 100, 'Unexpected Lucide import footprint');
assert(
  !names.some((x) =>
    /lucide-react-native\/dist\/esm\/(?:lucide-react-native|icons\/index)\.mjs$/.test(x),
  ),
);
const testEntries = appNames.filter((x) => x.startsWith('test/'));
assert.ok(appNames.includes(expected), 'wrong Metro entry, expected ' + expected);
assert.deepEqual(testEntries, target === 'release' ? [] : [expected]);
assert.equal(
  names.some((x) => x.endsWith('/domain/test/fixtures.ts')),
  target === 'benchmark',
);
assert.ok(!names.some((x) => /thu-learn-lib|@robertying|[\/]\.work[\/]learnx/.test(x)));
// Hermes does not list JSON-only modules in its source map. Check their actual bytecode strings.
const bundle = readFileSync(
  'apps/mobile/android/app/build/generated/assets/react/release/index.android.bundle',
);
function embedded(value) {
  return bundle.includes(value) || bundle.includes(Buffer.from(value, 'utf16le'));
}
const notices = JSON.parse(readFileSync('apps/mobile/src/licenses.json', 'utf8'));
for (const dependency of ['lucide-react-native', 'expo', 'react-native']) {
  const row = notices.find((item) => item.name === dependency);
  assert.ok(row?.text && embedded(row.text), 'missing bundled license ' + dependency);
}
for (const retired of [
  'Rui Ying',
  'robertying/learnX',
  '清华大学信息化技术中心',
  'b512f818',
  'thu-learn-lib',
]) {
  assert.ok(!embedded(retired), 'unexpected retired attribution or dependency ' + retired);
}
const cards = JSON.parse(readFileSync('apps/mobile/src/materials/files.json', 'utf8'));
for (const [id, data] of Object.entries(cards)) assert.ok(embedded(data), 'offline PDF missing ' + id);
let campusRows = 0;
let releaseVersion;
if (target === 'release') {
  releaseVersion = JSON.parse(readFileSync('apps/mobile/app.json', 'utf8')).expo.version;
  for (const pkg of ['package.json', 'apps/mobile/package.json']) {
    assert.equal(JSON.parse(readFileSync(pkg, 'utf8')).version, releaseVersion, pkg);
  }
  assert.ok(
    embedded(releaseVersion),
    'Missing app version ' + releaseVersion + ' in Hermes. Rebuild the Android release bundle.',
  );
  const feed = JSON.parse(readFileSync('packages/content/src/notices/snapshot.json', 'utf8'));
  for (const [channel, latest] of Object.entries(feed.channels)) {
    if (latest.at) assert.ok(embedded(latest.at), 'outdated notice column ' + channel);
    for (const row of latest.rows) {
      assert.ok(embedded(row.url) && embedded(row.title), 'outdated notice index ' + channel);
      campusRows++;
    }
  }
  assert.ok(campusRows > 0, 'empty notice index');
}
const seed = JSON.parse(readFileSync('packages/content/dut-campus.seed.json', 'utf8'));
for (const item of [...seed.sources, ...seed.courses, ...seed.guides, ...seed.deadlines]) {
  assert.ok(embedded(item.id) && embedded(item.title), 'missing content ' + item.id);
}
console.log(
  JSON.stringify({
    expected,
    releaseVersion,
    testEntries,
    modules: names.length,
    iconModules: icons.length,
    localModules: appNames.length,
    embeddedSeed: true,
    campusRows,
    embeddedPdfs: true,
    licenseNotices: true,
    oldCampusSdk: false,
  }),
);
