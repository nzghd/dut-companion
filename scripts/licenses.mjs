// Generate attribution files without executing dependency code or using the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { compareReleasePackages } from './license-layout.mjs';

const root = fs.realpathSync(fileURLToPath(new URL('..', import.meta.url)));
const verify = process.argv.includes('--check');
const compare = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
const slash = (value) => value.replaceAll('\\', '/');
const relative = (file) => slash(path.relative(root, file));
const location = (file) => path.resolve(root, file);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const available = (file) => fs.existsSync(location(file));
function guard(file) {
  const rel = relative(fs.realpathSync(location(file)));
  if (rel === '..' || rel.startsWith('../') || path.isAbsolute(rel))
    throw Error('Dependency path outside checkout');
}
function read(file) {
  guard(file);
  return fs.readFileSync(location(file));
}
const json = (file) =>
  JSON.parse(
    read(file)
      .toString('utf8')
      .replace(/^\uFEFF/, ''),
  );
const entries = (file) => {
  if (!available(file)) return [];
  guard(file);
  return fs
    .readdirSync(location(file), { withFileTypes: true })
    .filter((d) => !d.isSymbolicLink())
    .sort((a, b) => compare(a.name, b.name));
};
const files = new Map();
const sensitive =
  /(?:^|[\s"'(])(?:[a-z]:[\\/]|file:\/\/\/|\/(?:Users|home|Volumes|mnt)\/)|-----BEGIN [\w ]*PRIVATE KEY-----|\b(?:gh[pousr]_|npm_|sk-proj-)[a-zA-Z0-9_-]{24,}|https?:\/\/[^/\s@]+:[^/\s@]+@/im;
function output(file, contents) {
  if (
    !file.startsWith('docs/licenses/') &&
    !['docs/third-party.md', 'apps/mobile/src/licenses.json', 'apps/mobile/src/project-license.json'].includes(file)
  )
    throw Error('Unexpected output');
  const bytes = Buffer.isBuffer(contents) ? contents : Buffer.from(contents, 'utf8');
  if (sensitive.test(bytes.toString('utf8')))
    throw Error('Refusing machine-specific or secret content: ' + file);
  files.set(file, bytes);
}
const outputJson = (file, value, indent = 2) =>
  output(file, JSON.stringify(value, null, indent) + '\n');
const problems = [];
function archive(source, bytes) {
  const text = bytes.toString('utf8');
  if (!text.trim()) return null;
  if (text.includes('\0') || sensitive.test(text)) {
    problems.push(source);
    return null;
  }
  const digest = sha(bytes);
  const file = 'text/' + digest + '.txt';
  output('docs/licenses/' + file, bytes);
  return { source, file, sha256: digest };
}
const legalName =
  /^(?:licen[sc]es?|notices?|copyright(?:notice)?|copying|third[._ -]?party[._ -]?(?:notices?|licenses?)(?:text)?)(?:[._ -](?:mit|bsd|apache|third-party|2\.0|lgpl|gpl|unlicense))?(?:\.md|\.txt|\.rst)?$/i;
const npmPackages = new Map(),
  byPath = new Map();
const roots = ['', 'apps/mobile/', 'packages/content/', 'packages/domain/'];
const appDirect = new Set(
  ['apps/mobile/package.json', 'packages/content/package.json', 'packages/domain/package.json']
    .flatMap((file) => Object.keys(json(file).dependencies ?? {}))
    .filter((name) => !name.startsWith('@dut/')),
);
const devDirect = new Set(
  roots.flatMap((prefix) => Object.keys(json(prefix + 'package.json').devDependencies ?? {})),
);
const lock = read('pnpm-lock.yaml').toString('utf8');
const repository = (manifest) =>
  (typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url) ?? null;
function scanModules(dir) {
  for (const e of entries(dir)) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue;
    const folder = dir + '/' + e.name;
    if (e.name.startsWith('@')) {
      scanModules(folder);
      continue;
    }
    if (!available(folder + '/package.json')) continue;
    const manifest = json(folder + '/package.json');
    const { name, version } = manifest;
    if (typeof name !== 'string' || typeof version !== 'string' || name.startsWith('@dut/')) continue;
    const key = name + '@' + version;
    const license =
      typeof manifest.license === 'string' ? manifest.license : (manifest.license?.type ?? '未声明');
    const row = npmPackages.get(key) ?? {
      name,
      version,
      license,
      paths: [],
      files: [],
      contexts: [],
      repo: repository(manifest),
    };
    if (row.license !== license) throw Error('Conflicting license metadata: ' + key);
    row.paths.push(folder);
    for (const item of entries(folder)) {
      if (!item.isFile() || !legalName.test(item.name)) continue;
      const source = folder + '/' + item.name;
      const proof = archive(source, read(source));
      if (proof) row.files.push(proof);
    }
    npmPackages.set(key, row);
    byPath.set(folder, row);
    scanModules(folder + '/node_modules');
  }
}
for (const prefix of roots) scanModules(prefix + 'node_modules');
const rows = [...npmPackages.values()].sort((a, b) =>
  compare(a.name + '@' + a.version, b.name + '@' + b.version),
);
if (!rows.length) throw Error('Install the locked dependencies first.');
const lookup = (name) =>
  byPath.get('apps/mobile/node_modules/' + name) ?? byPath.get('node_modules/' + name);
for (const row of rows) {
  const rootCopy = lookup(row.name) === row;
  if (rootCopy && appDirect.has(row.name)) row.contexts.push('直接依赖');
  if (rootCopy && devDirect.has(row.name)) row.contexts.push('开发工具');
  // These releases provide the full MIT notice at the end of their README.
  // Keep only the notice, so no README examples are copied into the archive.
  if (row.name === 'bplist-parser' && !row.files.length && row.license === 'MIT') {
    for (const dir of row.paths) {
      const source = dir + '/README.md';
      if (!available(source)) continue;
      const bytes = read(source);
      const offset = bytes.lastIndexOf('(The MIT License)');
      if (offset < 0) continue;
      const section = bytes.subarray(offset);
      const text = section.toString('utf8');
      if (
        !text.startsWith('(The MIT License)') ||
        !text.includes('Copyright (c) 2012 Near Infinity Corporation') ||
        !text.trimEnd().endsWith('OTHER DEALINGS IN THE SOFTWARE.') ||
        section.length > 1220
      )
        continue;
      const proof = archive(source, section);
      if (proof) row.files.push({ ...proof, offset });
    }
  }
  const parent = row.name.startsWith('@react-native/')
    ? lookup('react-native')
    : row.name.startsWith('@esbuild/')
      ? lookup('esbuild')
      : undefined;
  if (
    !row.files.length &&
    row.repo &&
    row.repo === parent?.repo &&
    row.version === parent.version &&
    row.license === parent.license &&
    parent.files.length
  ) {
    row.files.push({
      ...parent.files[0],
      basis: '同仓、同版本、相同许可声明的 ' + parent.name + ' 包',
    });
  }
}
for (const row of rows) delete row.repo;
for (const name of appDirect)
  if (!lookup(name)) throw Error('Missing installed app dependency: ' + name);

// Source maps are read locally. Keep only package paths and versions, never source text.
const mapFile =
  'apps/mobile/android/app/build/generated/sourcemaps/react/release/index.android.bundle.map';
const mapFallback =
  'apps/mobile/android/app/build/intermediates/sourcemaps/react/release/index.android.bundle.packager.map';
const mapSnapshot = 'docs/licenses/runtime.json';
function entryKind(sources) {
  const paths = sources.map(slash);
  const has = (file) =>
    paths.some(
      (name) =>
        name === file || name === 'apps/mobile/' + file || name.endsWith('/apps/mobile/' + file),
    );
  if (has('test/benchmark.tsx')) return 'Android release 性能测试入口';
  if (has('test/clock.tsx')) return 'Android release 跨年测试入口';
  if (has('index.ts')) return 'Android release 应用入口';
  return 'Android release 未确认入口';
}
let metro = { kind: '未提供', packages: [] };
let sourceVerification;
if (available(mapFile) || available(mapFallback)) {
  const { sources } = json(available(mapFile) ? mapFile : mapFallback);
  const unique = new Map();
  for (const source of sources) {
    const normal = slash(source);
    const start = normal.indexOf('node_modules/');
    if (start === -1) continue;
    const packagePath = normal
      .slice(start)
      .match(/^(?:node_modules\/(?:@[^/]+\/)?[^/]+\/)*node_modules\/(?:@[^/]+\/)?[^/]+/);
    if (!packagePath) continue;
    const modulePath = packagePath[0];
    const row = byPath.get(modulePath);
    if (!row)
      throw Error('Source map includes an unrecognized package. Regenerate after installation.');
    unique.set(modulePath, { path: modulePath, name: row.name, version: row.version });
  }
  metro = {
    kind: entryKind(sources),
    packages: [...unique.values()].sort((a, b) => compare(a.path, b.path)),
  };
} else if (available(mapSnapshot)) {
  metro = json(mapSnapshot);
  if (!available('docs/licenses/npm.json')) throw Error('Missing archived npm license inventory');
  const recorded = json('docs/licenses/npm.json');
  sourceVerification = compareReleasePackages(rows, recorded);
  // The previous Android bundle is the only evidence for its runtime paths.
  // Keep current package identities, notice bytes and direct dependencies.
  const historical = new Map(recorded.map((item) => [item.name + '@' + item.version, item]));
  byPath.clear();
  for (const row of rows) {
    const snapshot = historical.get(row.name + '@' + row.version);
    row.paths = snapshot.paths;
    row.files = snapshot.files;
    for (const key of row.paths) byPath.set(key, row);
  }
}
for (const entry of metro.packages) {
  const row = byPath.get(entry.path);
  if (!row || row.name !== entry.name || row.version !== entry.version)
    throw Error('Stale Metro inventory. Run the Android release build first.');
  if (!row.contexts.includes('Android JS')) row.contexts.push('Android JS');
}
outputJson(mapSnapshot, metro);

// Read only license/notice members and a single nested classes.jar in local Gradle artifacts.
// No archive file names become filesystem paths. Unsupported ZIP64 or encrypted records are skipped.
function readZip(buffer, source, collected, nested = false) {
  const footer = buffer.lastIndexOf(Buffer.from('504b0506', 'hex'));
  if (footer < 0 || footer + 22 > buffer.length) throw Error('unsupported ZIP directory');
  let position = buffer.readUInt32LE(footer + 16);
  const count = buffer.readUInt16LE(footer + 10);
  if (count === 0xffff || position === 0xffffffff) throw Error('ZIP64');
  for (let i = 0; i < count; i++) {
    const p = position;
    if (buffer.readUInt32LE(p) !== 0x02014b50) throw Error('bad central directory');
    const nameSize = buffer.readUInt16LE(p + 28);
    position = p + 46 + nameSize + buffer.readUInt16LE(p + 30) + buffer.readUInt16LE(p + 32);
    const member = buffer.toString('utf8', p + 46, p + 46 + nameSize);
    const isJar = !nested && member === 'classes.jar';
    if (!isJar && !legalName.test(path.posix.basename(member))) continue;
    if (
      !/^[\w.@/+ -]+$/.test(member) ||
      member.startsWith('/') ||
      member.includes('..') ||
      member.endsWith('/')
    )
      continue;
    const max = isJar ? 32 * 1024 * 1024 : 2 * 1024 * 1024;
    const offset = buffer.readUInt32LE(p + 42);
    const method = buffer.readUInt16LE(p + 10);
    if (buffer.readUInt16LE(p + 8) & 1 || buffer.readUInt32LE(p + 24) > max || ![0, 8].includes(method))
      throw Error('unsupported ZIP entry');
    if (buffer.readUInt32LE(offset) !== 0x04034b50) throw Error('missing local header');
    const data = offset + 30 + buffer.readUInt16LE(offset + 26) + buffer.readUInt16LE(offset + 28);
    const compressed = buffer.subarray(data, data + buffer.readUInt32LE(p + 20));
    const content = method === 0 ? compressed : inflateRawSync(compressed, { maxOutputLength: max });
    if (content.length !== buffer.readUInt32LE(p + 24)) throw Error('invalid size');
    const original = source + '!/' + member;
    if (isJar) readZip(content, original, collected, true);
    else {
      const proof = archive(original, content);
      if (proof) collected.push(proof);
    }
  }
}

const gradleLog = '.work/gradle-deps.log';
const gradleInventory = 'docs/licenses/android.json';
const gradleCache = '.work/gradle/caches/modules-2/files-2.1';
const expoCaches = [...byPath.keys()].filter((folder) => available(folder + '/local-maven-repo'));
function xmlText(xml, tag) {
  const raw = xml.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'))?.[1]?.trim();
  return raw?.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replaceAll('&amp;', '&') ?? '';
}
function parsePom(file, owner, depth = 0) {
  const xml = read(file)
    .toString('utf8')
    .replace(/<!--[\s\S]*?-->/g, '');
  const found = [...xml.matchAll(/<license>([\s\S]*?)<\/license>/g)]
    .map(([, node]) => {
      const name = xmlText(node, 'name');
      const url = xmlText(node, 'url');
      const safeUrl = /^https?:\/\/[a-zA-Z0-9.-]+(?:\/[\w./%+~-]*)?(?:#[\w.-]+)?$/.test(url) ? url : '';
      return { name, url: safeUrl, declaredBy: owner };
    })
    .filter((record) => record.name || record.url);
  if (found.length || depth >= 5) return found;
  const parent = xmlText(xml, 'parent');
  const fields = ['groupId', 'artifactId', 'version'].map((k) => xmlText(parent, k));
  if (fields.some((s) => !/^[\w.+-]+$/.test(s) || s.includes('..'))) return [];
  const base = gradleCache + '/' + fields.join('/');
  for (const hash of entries(base).filter((d) => d.isDirectory())) {
    const folder = base + '/' + hash.name;
    const parentPom = entries(folder).find((d) => d.isFile() && d.name.endsWith('.pom'));
    if (parentPom) return parsePom(folder + '/' + parentPom.name, fields.join(':'), depth + 1);
  }
  return [];
}
function coordinateFiles(coordinate) {
  const [group, id, version] = coordinate.split(':');
  const folder = gradleCache + '/' + group + '/' + id + '/' + version;
  let artifacts = entries(folder)
    .filter((e) => e.isDirectory())
    .flatMap((e) => {
      const sub = folder + '/' + e.name;
      return entries(sub)
        .filter((f) => f.isFile())
        .map((f) => sub + '/' + f.name);
    });
  let sourcePackage = null;
  if (!artifacts.length) {
    const suffix = '/local-maven-repo/' + group.replaceAll('.', '/') + '/' + id + '/' + version;
    const provider = expoCaches.find((d) => available(d + suffix));
    if (provider) {
      artifacts = entries(provider + suffix)
        .filter((e) => e.isFile())
        .map((e) => provider + suffix + '/' + e.name);
      sourcePackage = provider;
    }
  }
  const pom = artifacts.find((f) => f.endsWith('.pom'));
  const licenses = pom ? parsePom(pom, coordinate) : [];
  const files = [];
  const skipped = [];
  for (const file of artifacts.filter(
    (f) => /\.(jar|aar)$/.test(f) && !/(?:sources|javadoc|debug|tests)\.jar$|-debug\.aar$/.test(f),
  )) {
    const name = path.basename(file);
    if (!/^[\w.@+~-]+$/.test(name)) continue;
    try {
      if (fs.statSync(location(file)).size > 180 * 1024 * 1024) throw Error('Oversize archive');
      readZip(read(file), coordinate + '/' + name, files);
    } catch {
      skipped.push(name);
    }
  }
  return { coordinate, sourcePackage, pom: Boolean(pom), licenses, files, skipped };
}
function gradleData() {
  if (!available(gradleLog) || !available(gradleCache)) {
    if (!available(gradleInventory)) return { projects: [], artifacts: [] };
    const prior = json(gradleInventory);
    for (const row of prior.artifacts)
      for (const item of row.files) {
        if (!/^text\/[a-f0-9]{64}\.txt$/.test(item.file)) throw Error('Invalid notice file');
        const file = 'docs/licenses/' + item.file;
        const bytes = read(file);
        if (sha(bytes) !== item.sha256) throw Error('Notice hash mismatch');
        output(file, bytes);
      }
    return prior;
  }
  const log = read(gradleLog).toString('utf8');
  const tree = log.match(/^releaseRuntimeClasspath[^\n]*\n([\s\S]+?)^\(c\) -/m);
  if (!tree || !log.includes('BUILD SUCCESSFUL'))
    throw Error('Cannot identify a complete releaseRuntimeClasspath report');
  const coordinates = new Set(),
    projects = new Set();
  for (const raw of tree[1].split(/\r?\n/)) {
    const match = raw.match(/^[ |]*(?:\+|\\)--- (.+)$/);
    if (!match || match[1].includes('(c)')) continue;
    const value = match[1].replace(/\s+\(\*\)$/, '').trim();
    if (value.startsWith('project :')) {
      const name = value.slice('project :'.length);
      if (!/^[\w.-]+$/.test(name)) throw Error('Unexpected project ID');
      projects.add(name);
      continue;
    }
    const [requested, selected] = value.split(' -> ');
    const found = selected
      ? selected.includes(':')
        ? selected
        : requested.split(':').slice(0, 2).join(':') + ':' + selected
      : requested;
    if (!/^[\w.-]+:[\w.-]+:[\w.+-]+$/.test(found) || found.includes('..'))
      throw Error('Unrecognized Gradle coordinate');
    coordinates.add(found);
  }
  return {
    projects: [...projects].sort(compare),
    artifacts: [...coordinates].sort(compare).map(coordinateFiles),
  };
}
const android = gradleData();
outputJson(gradleInventory, android);
for (const project of android.projects) {
  const name =
    { 'expo-dom-webview': '@expo/dom-webview', 'expo-log-box': '@expo/log-box' }[project] ?? project;
  const row = lookup(name);
  if (row && !row.contexts.includes('Android 原生')) row.contexts.push('Android 原生');
}
for (const artifact of android.artifacts) {
  const row = byPath.get(artifact.sourcePackage);
  if (row && !row.contexts.includes('Android 原生')) row.contexts.push('Android 原生');
}

// App notices are self-contained. Keep the original texts and author notices, even when
// one package ships an additional license alongside its package.json declaration.
const appRows = rows.filter((row) => row.contexts.some((c) => c !== '开发工具'));
const priority = [
  'lucide-react-native',
  'react',
  'react-native',
  'expo',
  'expo-sqlite',
  'expo-notifications',
  'zod',
];
const rank = (row) => (priority.includes(row.name) ? priority.indexOf(row.name) : priority.length);
appRows.sort((a, b) => rank(a) - rank(b) || compare(a.name, b.name));
function appRow({ name, version, license, files: proof }) {
  const texts = [...new Set(proof.map((x) => x.file))].map((p) =>
    files.get('docs/licenses/' + p).toString('utf8'),
  );
  if (!texts.length || texts.some((t) => t.includes('\uFFFD')))
    throw Error('Missing app notice for ' + name);
  return { name, version, license, text: texts.join('\n\n') };
}
const mobile = appRows.map(appRow);
const appendix = (p) =>
  read('third_party/' + p)
    .toString('utf8')
    .replace(/\r\n/g, '\n');
for (const name of ['pdfjs-dist', 'tesseract.js-core']) {
  if (!mobile.some((row) => row.name === name))
    mobile.push(appRow(rows.find((row) => row.name === name)));
}
mobile.push(
  {
    name: 'Adobe GB1 CMaps',
    version: json('node_modules/pdfjs-dist/package.json').version,
    license: 'Adobe CMap',
    text: appendix('offline-reader/Adobe-CMap-LICENSE.txt'),
  },
  {
    name: 'Tesseract chi_sim · 中文离线识别',
    version: json('node_modules/@tesseract.js-data/chi_sim/package.json').version,
    license: 'Apache-2.0 · model',
    text:
      'Simplified Chinese, tessdata 4.0.0_best_int, Tesseract contributors. Packaged by @tesseract.js-data/chi_sim (MIT metadata). https://github.com/naptha/tessdata\n\n' +
      appendix('offline-reader/Apache-2.0.txt'),
  },
  {
    name: 'AI Contest Hub · 加速科学 · 算法空间站',
    version: '2026-12-26',
    license: '赛事数据来源 · 上游声明',
    text:
      '加速科学 (Accelerated Science) · 算法空间站\nhttps://github.com/nhdzTVlxb/ai-contest-hub\n赛事字段经离线筛选及核对，具体以各主办方公告为准。上游代码许可和品牌声明如下。\n\n' +
      appendix('ai-contest-hub/LICENSE') +
      '\n' +
      appendix('ai-contest-hub/NOTICE'),
  },
);
if (!mobile.some((row) => row.name === 'lucide-react-native' && row.text.includes('Cole Bemis')))
  throw Error('Missing Feather attribution');
const mobilePath = 'apps/mobile/src/licenses.json';
// Keep the first-party notice out of the third-party package inventory.
outputJson('apps/mobile/src/project-license.json', read('LICENSE').toString('utf8').split('\n'));
outputJson(mobilePath, mobile, 0);
outputJson('docs/licenses/npm.json', rows);
const code = (x) =>
  String.fromCharCode(96) + String(x).replaceAll('|', '\\|') + String.fromCharCode(96);
const escape = (x) => x.replaceAll('|', '\\|').replace(/[\r\n]/g, ' ');
function noticeLinks(proof, prefix = '') {
  const unique = [...new Map(proof.map((v) => [v.file, v])).values()];
  return (
    unique
      .map(
        (v) => '[' + (v.basis ? '同仓参考' : v.source.split('/').pop()) + '](' + prefix + v.file + ')',
      )
      .join(' · ') || '仅声明'
  );
}
const absent = rows.filter((row) => !row.files.length);
const family = rows.filter((row) => row.files.some((item) => item.basis));
const actualNpm = rows.filter((row) =>
  row.files.some((item) => !item.basis && item.offset === undefined),
);
const sections = rows.filter((row) => row.files.some((item) => item.offset !== undefined));
const npmDoc = [
  '# npm 安装清单',
  '',
  '从当前工作区实际安装位置读取名称、版本与清单中的许可声明。相同名称版本合并展示，保留全部相对路径。每条原文的包内文件名、归档位置和 SHA-256 见 [npm.json](npm.json)。',
  '',
  '“同仓参考”指同版本、同仓库、相同许可声明的 React Native 或 esbuild 主包文本。对应子包根目录没有单独提供原文。README.md 链接只保留文件末尾的许可正文，索引中的 offset 为起始字节位置。是否进入移动包需结合构建记录核对。',
  '',
  '| 包名 | 版本 | 声明 | 依据 | 许可与署名 | 实际安装位置 |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows.map(
    (row) =>
      '| ' +
      [
        code(row.name),
        code(row.version),
        escape(row.license),
        row.contexts.join('、') || '传递依赖',
        noticeLinks(row.files),
        row.paths.map(code).join('<br>'),
      ].join(' | ') +
      ' |',
  ),
  '',
];
output('docs/licenses/npm.md', npmDoc.join('\n'));

const native = android.artifacts;
const inherited = native.filter((record) =>
  record.licenses.some((item) => item.declaredBy !== record.coordinate),
);
const missingPom = native.filter((x) => !x.licenses.length);
const originalNative = native.filter((x) => x.files.length);
const skippedNative = native.filter((x) => x.skipped.length);
const androidDoc = [
  '# Android 发行运行时依赖',
  '',
  '根据 Gradle 的 releaseRuntimeClasspath 依赖树取最终解析结果。忽略仅作为约束的行，按解析后的 Maven 坐标去重。项目模块单列。坐标不表示所有代码都保留在最终 APK 中。',
  '',
  '从本机构建缓存或 Expo 包内的 Maven 仓库读取 POM。子级未声明时向上查找最多五层父级 POM。名称、许可网址、声明所在坐标及提取原文的归档成员路径见 [android.json](android.json)。表中“仅声明”表示未在所读归档的指定位置发现非空原文。',
  '',
  '项目模块有 ' + (android.projects.map(code).join('、') || '待构建') + '。',
  '',
  '| 解析后坐标 | POM 中的许可名称 | 声明来源 | 原文及声明文件 |',
  '| --- | --- | --- | --- |',
  ...native.map(
    (record) =>
      '| ' +
      [
        code(record.coordinate),
        record.licenses.map((x) => escape(x.name || x.url)).join('、') || '待核对',
        record.licenses[0]?.declaredBy !== record.coordinate && record.licenses.length
          ? '父级 ' + code(record.licenses[0].declaredBy)
          : record.sourcePackage
            ? code(record.sourcePackage)
            : record.pom
              ? '构建缓存'
              : '未找到',
        noticeLinks(record.files),
      ].join(' | ') +
      ' |',
  ),
  '',
];
output('docs/licenses/android.md', androidDoc.join('\n'));

const unresolved = rows.filter((row) => !lock.includes(row.name + '@' + row.version));
if (unresolved.length)
  throw Error(
    'Installed module versions do not match pnpm-lock.yaml: ' +
      unresolved.map((row) => row.name).join(', '),
  );
const archived = [...files.keys()].filter((name) => name.startsWith('docs/licenses/text/')).length;
const top = [
  '# 第三方组件与署名',
  '',
  '本地内容和个人记录可离线使用，学校网页需要联网。下表区分安装目录、打包记录和第三方声明，方便复核移动端与开发环境各自涉及的组件。',
  '',
  '| 范围 | 本次核对 | 明细 |',
  '| --- | --- | --- |',
  '| npm 安装 | ' +
    byPath.size +
    ' 个安装位置，合并为 ' +
    rows.length +
    ' 个包名与版本组合，均在锁文件中找到 | [逐包路径和许可](licenses/npm.md) · [原文件索引](licenses/npm.json) |',
  '| Metro | ' +
    metro.kind +
    '，源映射引用 ' +
    metro.packages.length +
    ' 个安装位置 | [包名与版本](licenses/runtime.json) |',
  '| Android 原生 | ' +
    android.projects.length +
    ' 个项目模块，' +
    native.length +
    ' 个解析后的 Maven 坐标。' +
    inherited.length +
    ' 项由父 POM 提供许可声明 | [坐标和声明](licenses/android.md) · [原文件索引](licenses/android.json) |',
  '| 应用内许可 | ' +
    mobile.length +
    ' 项组件与数据来源声明 | [按需加载的数据](../apps/mobile/src/licenses.json) |',
  '',
  '应用内清单包含移动端与内容包的直接依赖、Metro 源映射中出现的包，以及 Gradle 项目和 Expo 本地 Maven 仓库能对应到的 npm 包。该范围也涵盖部分 Web 适配组件。开发工具与更多传递依赖可在上面的完整安装清单查询。',
  '',
  '## 署名与使用范围',
  '',
  '- 校园功能的[独立实现与验证](independence.md)和[外部参考记录](references.md)单独列出。',
  '- Lucide React Native 的许可同时包含 Lucide Icons and Contributors 的 ISC 文本、派生图标名单和 Cole Bemis 的 Feather MIT 声明。应用内保留完整文件。',
  '- React、React Native、Expo、React Navigation、Zod 等组件按实际安装版本列出。相同字节的许可与声明只在文档目录保留一份，用 SHA-256 区分。共归档 ' +
    archived +
    ' 个不同的非空文本文件。以下表格列出移动端清单，完整原文可直接打开。',
  '',
  '| 名称 | 版本 | 包声明 | 收录依据 | 原文 |',
  '| --- | --- | --- | --- | --- |',
  ...appRows.map(
    (row) =>
      '| ' +
      [
        code(row.name),
        code(row.version),
        escape(row.license),
        row.contexts.join('、'),
        noticeLinks(row.files, 'licenses/'),
      ].join(' | ') +
      ' |',
  ),
  '',
  '## 缺口与复核边界',
  '',
  '- ' +
    actualNpm.length +
    ' 个 npm 包版本在包根目录提供了可归档的许可或声明文件。' +
    sections.length +
    ' 个版本的完整许可取自 README 末尾。' +
    family.length +
    ' 个子包引用同仓同版本的主包文本，已在索引标明。另有 ' +
    absent.length +
    ' 个包版本只读到声明，没有找到包根目录原文。它们未进入本次应用内清单。',
  '- ' +
    originalNative.length +
    ' 个 Maven 坐标从 JAR、AAR 或 AAR 内的 classes.jar 提取到许可或声明文件。其余条目保留 POM 中的许可声明。' +
    (missingPom.length ? missingPom.length + ' 个坐标缺少 POM 许可声明。' : '') +
    (skippedNative.length ? skippedNative.length + ' 个坐标的部分文件无法解析。' : '') +
    '归档保留原字节，少量第三方通知可能使用非 UTF-8 编码。',
  '- 当前清单未核对 iOS 构建产生的 CocoaPods 和系统组件，未从二进制文件推断所有嵌套依赖。课程卡中的字体子集与系统字体不属于 npm 包扫描范围。正式发布前应核对目标平台的最终构建、附带字体和原生库的授权及声明。',
  '- 清单按本机依赖快照生成。锁文件 SHA-256 为 ' +
    code(sha(read('pnpm-lock.yaml'))) +
    '。源映射只证明该次构建实际引用的包。如果标记为性能测试、跨年测试或未确认入口，请在正式构建完成后重新生成。',
  '',
  '### 仅记录许可声明的 npm 版本',
  '',
  absent.map((r) => code(r.name + '@' + r.version)).join('、') || '无。',
  '',
  '## 重新生成与检查',
  '',
  '在工程根目录根据锁文件安装依赖后运行。生成脚本只读清单、许可、源映射和本机构建资料。不会运行依赖包代码、上传依赖或保存本机绝对路径。',
  '',
  '~~~powershell',
  '. ./scripts/env.ps1',
  'node scripts/licenses.mjs',
  'node scripts/licenses.mjs --check',
  '~~~',
  '',
  '脚本优先读取 Android 发行构建的 Metro 源映射和 ' +
    code('.work/gradle-deps.log') +
    '。没有原生构建时，先核对当前安装的每个包名、版本、声明和许可原文摘要，再按归档的 Android 路径复核运行时快照。重装后重复包的数量和位置可能不同。更新依赖或更换系统后，请在实际目标环境重新生成。' +
    code('--check') +
    ' 仅比对已生成文件，不写入磁盘。',
  '',
];
output('docs/third-party.md', top.join('\n'));
if (problems.length) throw Error('Some non-text or machine-specific notices need manual review.');
let changed = 0;
for (const [name, bytes] of files) {
  if (available(name) && read(name).equals(bytes)) continue;
  changed++;
  if (verify) continue;
  const target = location(name);
  const parent = path.dirname(target);
  let existing = parent;
  while (!fs.existsSync(existing)) existing = path.dirname(existing);
  guard(existing);
  fs.mkdirSync(parent, { recursive: true });
  guard(parent);
  if (available(name)) guard(name);
  fs.writeFileSync(target, bytes);
}
if (verify && changed) throw Error(changed + ' generated notice files out of date');
console.log(
  JSON.stringify(
    {
      verified: verify,
      sourceVerification,
      changed,
      locations: byPath.size,
      npm: rows.length,
      standalone: actualNpm.length,
      readmeSections: sections.length,
      sameRepository: family.length,
      metadataOnly: absent.length,
      metro: metro.kind,
      metroModules: metro.packages.length,
      appNotices: mobile.length,
      noticeBytes: files.get(mobilePath).length,
      maven: native.length,
      fromParent: inherited.length,
      missingPomLicense: missingPom.length,
      embeddedNative: originalNative.length,
      skipped: skippedNative.length,
      uniqueTexts: archived,
    },
    null,
    2,
  ),
);
