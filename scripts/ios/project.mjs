import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Use the parsers pinned by Expo's config plugins in the current lock file.
const require = createRequire(import.meta.url);
const plugin = createRequire(require.resolve('@expo/config-plugins/package.json'));
const plist = plugin('@expo/plist').default;
const xcode = plugin('xcode');
const root = resolve('apps/mobile');
const ios = join(root, 'ios');
const config = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
const read = (p) => readFileSync(join(ios, p), 'utf8');
const unquote = (v) => String(v).replace(/^"|"$/g, '');

function run(binary, args, cwd, env = {}) {
  const result = spawnSync(binary, args, {
    cwd,
    env: { ...process.env, EXPO_NO_TELEMETRY: '1', ...env },
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(binary + ' 执行未完成，请检查上一条错误。');
}
function expo(args, env) {
  run(process.execPath, [resolve('node_modules/expo/bin/cli'), ...args], root, env);
}
function ensureProject() {
  if (!existsSync(ios)) {
    if (process.platform === 'win32')
      throw Error(
        'Windows 版 Expo 会跳过 iOS，请在 Mac 运行 pnpm ios:prepare，或解压带有 ios 目录的源码包。',
      );
    expo(
      [
        'prebuild',
        '--platform',
        'ios',
        '--no-install',
        '--skip-dependency-update',
        'react-native,react',
      ],
      { EXPO_OFFLINE: '1' },
    );
  }
  if (!existsSync(join(ios, 'app.xcodeproj/project.pbxproj')))
    throw Error('已有 ios 目录不完整，已原样保留。请在新的源码目录中生成。');
}
async function validate() {
  const project = xcode.project(join(ios, 'app.xcodeproj/project.pbxproj')).parseSync();
  const target = project.getFirstTarget();
  assert.equal(unquote(target.firstTarget.name), 'app');
  const configs = Object.values(project.pbxXCBuildConfigurationSection()).filter(
    (c) => c.buildSettings?.PRODUCT_BUNDLE_IDENTIFIER,
  );
  assert.deepEqual(configs.map((c) => c.name).sort(), ['Debug', 'Release']);
  for (const { buildSettings: s } of configs) {
    assert.equal(unquote(s.TARGETED_DEVICE_FAMILY), '1,2');
    assert.equal(unquote(s.IPHONEOS_DEPLOYMENT_TARGET), '16.4');
    assert.equal(unquote(s.INFOPLIST_FILE), 'app/Info.plist');
    assert.equal(unquote(s.ASSETCATALOG_COMPILER_APPICON_NAME), 'AppIcon');
    assert.equal(
      unquote(s.PRODUCT_BUNDLE_IDENTIFIER),
      config.ios.bundleIdentifier,
      'Bundle ID 与 app.json 不一致。请在生成工程前修改配置，或在 Xcode 用本地签名配置覆盖。',
    );
  }
  const scheme = read('app.xcodeproj/xcshareddata/xcschemes/app.xcscheme');
  assert(
    scheme.includes('BlueprintIdentifier = "' + target.uuid + '"') &&
      scheme.includes('container:app.xcodeproj'),
  );
  for (const f of ['AppDelegate.swift', 'SceneDelegate.swift']) {
    assert(
      project.pbxSourcesBuildPhaseObj(target.uuid).files.some((o) => o.comment === f + ' in Sources'),
    );
    assert(read('app/' + f).includes('Expo'));
  }
  const info = plist.parse(read('app/Info.plist'));
  assert.equal(
    info.NSCameraUsageDescription,
    config.ios.infoPlist.NSCameraUsageDescription,
    'Sync the study camera usage description from app.json to app/Info.plist before testing photos.',
  );
  assert.equal(info.CFBundleDisplayName, config.name);
  assert.equal(info.CFBundleShortVersionString, config.version);
  assert.equal(info.CFBundleVersion, config.ios.buildNumber);
  assert.equal(info.NSAppTransportSecurity.NSAllowsArbitraryLoads, false);
  assert.equal(info.UIRequiresFullScreen, false);
  for (const postfix of ['', '~ipad']) {
    const list = info['UISupportedInterfaceOrientations' + postfix];
    for (const mode of ['Portrait', 'LandscapeLeft', 'LandscapeRight'])
      assert(list.includes('UIInterfaceOrientation' + mode));
  }
  assert(!plist.parse(read('app/app.entitlements'))['aps-environment']);
  assert.equal(plist.parse(read('app/Supporting/Expo.plist')).EXUpdatesEnabled, false);
  const podfile = read('Podfile');
  assert(
    podfile.includes('use_expo_modules!') &&
      podfile.includes("target 'app' do") &&
      podfile.includes("'16.4'"),
  );
  const folder = 'app/Images.xcassets/AppIcon.appiconset/';
  const icon = JSON.parse(read(folder + 'Contents.json')).images.find(
    (i) => i.platform === 'ios' && i.size === '1024x1024',
  );
  assert(icon?.filename);
  const png = readFileSync(join(ios, folder, icon.filename));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);
  assert([0, 2].includes(png[25]) && !png.includes(Buffer.from('tRNS')), 'iOS 图标必须为不透明图像');
  console.log(
    config.name,
    config.version,
    '(' + config.ios.buildNumber + ')',
    'iOS 16.4+ · iPhone / iPad · app.xcodeproj · Debug / Release · 图标、共享方案、Podfile、原生入口检查通过。此项不执行 Xcode 编译。',
  );
}

async function main() {
  const cmd = process.argv[2] || 'check';
  assert(['check', 'generate', 'prepare', 'simulator', 'device', 'open'].includes(cmd));
  if (!['generate', 'check'].includes(cmd) && process.platform !== 'darwin') {
    throw Error('安装原生依赖、签名与运行需要 Mac 和 Xcode。可以先用 pnpm ios:check 核验现有工程。');
  }
  if (cmd === 'check' && !existsSync(ios))
    throw Error('此目录尚无 Xcode 工程，未执行项目检查。请先在 Mac 运行 pnpm ios:prepare。');
  if (cmd !== 'check') ensureProject();
  await validate();
  if (cmd === 'generate' || cmd === 'check') return;
  run('xcodebuild', ['-version'], root);
  run('pod', ['--version'], ios);
  run('pod', ['install'], ios, { COCOAPODS_DISABLE_STATS: 'true' });
  const workspace = join(ios, 'app.xcworkspace');
  assert(existsSync(join(workspace, 'contents.xcworkspacedata')), '未找到 CocoaPods 工作区');
  const locked = read('Podfile.lock');
  for (const name of ['StudyPage', 'ExpoModulesCore', 'ExpoSQLite', 'ExpoNotifications']) {
    assert(locked.includes(name), 'Podfile.lock 未发现依赖 ' + name);
  }
  run('xcodebuild', ['-workspace', workspace, '-list'], ios);
  if (cmd === 'open') run('open', [workspace], ios);
  if (cmd === 'simulator') {
    run(
      'xcodebuild',
      [
        '-workspace',
        workspace,
        '-scheme',
        'app',
        '-configuration',
        'Release',
        '-destination',
        'generic/platform=iOS Simulator',
        '-derivedDataPath',
        resolve('.work/ios-derived'),
        'CODE_SIGNING_ALLOWED=NO',
        'build',
      ],
      ios,
    );
    const binary = resolve('.work/ios-derived/Build/Products/Release-iphonesimulator/app.app');
    assert(existsSync(join(binary, 'main.jsbundle')), '缺少内置的离线 JS 包');
    console.log('已生成模拟器专用 app.app，未安装到真机。');
  }
  if (cmd === 'device') {
    expo(['run:ios', '--device', '--configuration', 'Release', '--no-install', '--no-bundler']);
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
