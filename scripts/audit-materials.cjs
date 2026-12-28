// node --import tsx scripts/audit-materials.cjs [libdlut-repo ssdut-repo]
// The optional directories must contain the recorded commits. Only Git trees are read.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const {
  allMaterials,
  checkedOn,
  findMaterial,
  materialUrl,
  subjectIds,
} = require('../apps/mobile/src/materials/catalog/index.ts');
const { repositories } = require('../apps/mobile/src/materials/catalog/community.ts');
const proof = JSON.parse(readFileSync('docs/material-sources.json', 'utf8'));
assert.deepEqual(proof.repositories, repositories);
assert.equal(checkedOn, proof.checkedOn);
const dirs = process.argv.slice(2);
assert([0, 2].includes(dirs.length), 'Supply both Git directories or neither');
const visited = new Set();
for (const [i, repo] of ['libdlut', 'ssdut'].entries()) {
  const { revision, slug, branch } = repositories[repo];
  assert(/^[a-f0-9]{40}$/.test(revision));
  const tree = new Map();
  if (dirs.length) {
    const data = execFileSync('git', ['-C', dirs[i], 'ls-tree', '-r', '-t', '-z', revision], {
      encoding: 'utf8',
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
      windowsHide: true,
    });
    for (const line of data.split('\0').filter(Boolean)) {
      const pos = line.indexOf('\t'),
        [mode, type, sha] = line.slice(0, pos).split(' ');
      tree.set(line.slice(pos + 1), { mode, type, sha });
    }
  }
  const paths = proof.paths.filter((p) => p.repository === repo);
  for (const p of paths) {
    assert(!visited.has(p.id));
    visited.add(p.id);
    const m = findMaterial(p.id);
    assert(m && m.location === p.path && m.repository === repo);
    const dir = m.category === '目录';
    assert.equal(p.type, dir ? 'tree' : 'blob');
    assert.equal(
      decodeURIComponent(materialUrl(p.id)),
      'https://github.com/' + slug + '/' + p.type + '/' + branch + '/' + p.path,
    );
    assert(dir ? p.mode === '040000' : ['100644', '100755'].includes(p.mode));
    if (dirs.length)
      assert.deepEqual(tree.get(p.path), { type: p.type, mode: p.mode, sha: p.sha }, p.id);
  }
  console.log(
    slug,
    revision,
    paths.length,
    dirs.length ? 'paths and Git object IDs agree' : 'bundled receipts',
  );
}
for (const p of proof.pages) {
  assert(!visited.has(p.id));
  visited.add(p.id);
  assert.equal(materialUrl(p.id), p.url);
  assert(p.status === 200 && p.title.trim());
}
for (const m of allMaterials) assert.equal(visited.has(m.id), Boolean(m.url));
console.log(
  checkedOn,
  subjectIds.length,
  'topics',
  visited.size,
  'external entries',
  allMaterials.length - visited.size,
  'local exercise sets. No HTTP requests.',
);
