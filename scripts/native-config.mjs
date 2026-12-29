import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const repo = process.cwd();
const at = (p) => path.join(repo, p);
function run(tool, args) {
  return JSON.parse(
    execFileSync(process.execPath, [at('node_modules/' + tool), ...args], {
      cwd: at('apps/mobile'),
      env: { ...process.env, EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1', NODE_ENV: 'production' },
      encoding: 'utf8',
      windowsHide: true,
    }),
  );
}
const exp = run('expo/bin/cli', ['config', '--type', 'introspect', '--json']);
const cfg = exp._internal.modResults;
const modules = {};
for (const platform of ['apple', 'android']) {
  const all = run('expo-modules-autolinking/bin/expo-modules-autolinking.js', [
    'resolve',
    '--platform',
    platform,
    '--json',
  ]);
  modules[platform] = all.modules.map((x) => x.packageName);
  const set = modules[platform];
  for (const dep of [
    'card-preview',
    'expo-web-browser',
    'expo-notifications',
    'expo-sqlite',
    'expo-file-system',
    'expo-sharing',
    'expo-network',
    'expo-clipboard',
  ])
    assert.ok(set.includes(dep), platform + ' ' + dep);
  const local = all.modules.find((x) => x.packageName === 'card-preview');
  const type = platform === 'apple' ? 'StudyPageModule' : 'org.studenttrail.preview.CardPreviewModule';
  assert.ok(
    JSON.stringify(local).includes('PolicyReaderModule'),
    'Unlinked local PDF reader on ' + platform,
  );
  assert.ok(JSON.stringify(local).includes(type), 'Unlinked local module ' + type);
}
assert.equal(exp.ios.bundleIdentifier, exp.android.package);
assert.equal(exp.android.allowBackup, false);
assert.equal(exp.updates.enabled, false);
assert.equal(cfg.ios.expoPlist.EXUpdatesEnabled, false);
assert.equal(cfg.ios.infoPlist.NSAppTransportSecurity.NSAllowsArbitraryLoads, false);
assert.ok(cfg.ios.infoPlist.NSCameraUsageDescription?.trim(), 'Missing iOS study camera description');
// A missing FileProvider resource otherwise fails late during Android resource linking.
const photoRoot = 'apps/mobile/modules/card-preview/android/src/main/';
const manifest = fs.readFileSync(at(photoRoot + 'AndroidManifest.xml'), 'utf8');
assert.ok(manifest.includes('android:resource="@xml/study_photos"'));
const photoXML = fs.readFileSync(at(photoRoot + 'res/xml/study_photos.xml'), 'utf8');
assert.deepEqual(photoXML.match(/<[\w-]+-path\b/g), ['<cache-path']);
assert.match(photoXML, /<cache-path\b[^>]*\bpath="study-photos\/"/);
assert.ok(!cfg.ios.entitlements['aps-environment']);
assert.ok(!JSON.stringify(cfg).match(/\b(learnx|tsinghua|coursex)\b/i));
const output = {
  phase: 'Expo config and autolinking, before native compilation. Not an iOS build.',
  version: exp.version,
  name: exp.name,
  android: {
    package: exp.android.package,
    allowBackup: exp.android.allowBackup,
    modules: modules.android,
  },
  ios: {
    bundleId: exp.ios.bundleIdentifier,
    displayName: cfg.ios.infoPlist.CFBundleDisplayName,
    modules: modules.apple,
    quickLookFallback: true,
    customModule: 'StudyPageModule',
    localPolicyImporter: 'PolicyReaderModule',
    schemes: cfg.ios.infoPlist.CFBundleURLTypes,
    ats: cfg.ios.infoPlist.NSAppTransportSecurity,
    entitlements: cfg.ios.entitlements,
    updates: cfg.ios.expoPlist.EXUpdatesEnabled,
  },
  updates: exp.updates,
};
fs.mkdirSync('docs/evidence/build', { recursive: true });
fs.writeFileSync('docs/evidence/build/expo-config.json', JSON.stringify(output, null, 2) + '\n');
console.log(
  'Checked',
  exp.android.package,
  modules.android.length,
  'Android modules,',
  modules.apple.length,
  'Apple modules, OTA off, APNs entitlement absent.',
);
