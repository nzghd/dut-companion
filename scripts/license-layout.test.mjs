import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareReleasePackages } from './license-layout.mjs';

test('原创代码许可 · 应用内原文和各工作区的许可路径与仓库一致', () => {
  const root = new URL('../', import.meta.url);
  const read = (name) => readFileSync(new URL(name, root), 'utf8');
  const license = read('LICENSE');
  assert.match(license, /^MIT \+ NO CLAUDE License \(MITNC-1\.0\)\nSPDX-License-Identifier: LicenseRef-MITNC-1\.0\n/);
  assert.equal(JSON.parse(read('apps/mobile/src/project-license.json')).join('\n'), license);
  for (const dir of ['', 'apps/mobile/', 'packages/domain/', 'packages/content/']) {
    const pkg = JSON.parse(read(dir + 'package.json'));
    assert.match(pkg.license, /^SEE LICENSE IN /);
    const ref = new URL(dir + pkg.license.slice('SEE LICENSE IN '.length), root);
    assert.equal(ref.href, new URL('LICENSE', root).href);
  }
});

const pkg = (v, paths, hash = 'a') => ({
  name: 'lib',
  version: v,
  license: 'MIT',
  contexts: [],
  paths,
  files: paths.map((p) => ({
    source: p + '/LICENSE',
    file: 'text/' + hash.repeat(64) + '.txt',
    sha256: hash.repeat(64),
  })),
});
const root = 'node_modules/lib',
  nested = 'node_modules/example/node_modules/lib';
test('归档许可 · 同版本上移、下移和重复安装数量变化不改变授权文本', () => {
  assert.deepEqual(
    compareReleasePackages(
      [pkg('1', [root]), pkg('2', [nested])],
      [pkg('1', [nested]), pkg('2', [root])],
    ),
    { versions: 2, installedLocations: 2, releaseLocations: 2 },
  );
  assert.equal(
    compareReleasePackages([pkg('1', [root])], [pkg('1', [root, nested])]).releaseLocations,
    2,
  );
});
test('归档许可 · 实际版本、声明或原文变更仍失败', () => {
  const base = [pkg('1', [root])];
  for (const row of [
    pkg('2', [root]),
    pkg('1', [root], 'c'),
    { ...pkg('1', [root]), license: 'Apache-2.0' },
    { ...pkg('1', [root]), files: [] },
  ]) {
    assert.throws(() => compareReleasePackages([row], base));
  }
});
test('归档许可 · 每份副本都要存在相同声明，拒绝冒用其他目录', () => {
  const incomplete = pkg('1', [root, nested]);
  incomplete.files.pop();
  assert.throws(() => compareReleasePackages([incomplete], [pkg('1', [root])]));
  const misplaced = pkg('1', [root]);
  misplaced.files[0].source = nested + '/LICENSE';
  assert.throws(() => compareReleasePackages([misplaced], [pkg('1', [root])]));
  assert.throws(() => compareReleasePackages([pkg('1', ['../node_modules/lib'])], [pkg('1', [root])]));
});
test('归档许可 · 缺包、重复记录或直接依赖范围不同必须报错', () => {
  const lib = pkg('1', [root]);
  assert.throws(() => compareReleasePackages([], [lib]));
  assert.throws(() => compareReleasePackages([lib, lib], [lib]));
  assert.throws(() => compareReleasePackages([{ ...lib, contexts: ['直接依赖'] }], [lib]));
});
