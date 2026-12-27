// pnpm hoisting can place two locked versions under different parents after a
// clean install. Release paths belong to the release, never to a fresh source map.
import assert from 'node:assert/strict';

function identities(rows) {
  const paths = new Set();
  const result = new Map();
  for (const row of rows) {
    const id = row.name + '@' + row.version;
    assert(!result.has(id) && row.paths.length > 0, 'Invalid inventory row: ' + id);
    const perCopy = new Map();
    for (const p of row.paths) {
      assert(
        !paths.has(p) &&
          p.endsWith('node_modules/' + row.name) &&
          /^(?:apps\/mobile\/|packages\/(?:content|domain)\/)?(?:node_modules\/(?:@[\w.-]+\/)?[\w.-]+\/)*node_modules\/(?:@[\w.-]+\/)?[\w.-]+$/.test(
            p,
          ) &&
          !p.split('/').some((segment) => segment === '.' || segment === '..'),
        'Invalid package location: ' + id,
      );
      paths.add(p);
      perCopy.set(p, []);
    }
    for (const proof of row.files) {
      assert(
        /^[a-f0-9]{64}$/.test(proof.sha256) && proof.file === 'text/' + proof.sha256 + '.txt',
        'Invalid notice digest: ' + id,
      );
      const owner = proof.source.slice(0, proof.source.lastIndexOf('/'));
      // Some scoped packages reuse their parent's text. In that case also
      // compare the exact source, explanatory basis and optional byte offset.
      const label = JSON.stringify([
        proof.basis ? proof.source : proof.source.slice(owner.length + 1),
        proof.basis ?? null,
        proof.offset ?? null,
        proof.sha256,
      ]);
      if (proof.basis) {
        for (const list of perCopy.values()) list.push(label);
      } else {
        assert(perCopy.has(owner), 'Unmatched license location: ' + id);
        perCopy.get(owner).push(label);
      }
    }
    const copies = [...perCopy.values()].map((a) => a.sort());
    for (const copy of copies)
      assert.deepEqual(copy, copies[0], 'Different notices in duplicate installs: ' + id);
    result.set(id, {
      license: row.license,
      notices: copies[0],
      direct: row.contexts.filter((c) => c === '直接依赖' || c === '开发工具').sort(),
    });
  }
  return result;
}

// Only used without local Android build output. Preserve signed-off historical
// paths after independently checking every local package version and notice.
export function compareReleasePackages(local, release) {
  const installed = identities(local);
  const published = identities(release);
  assert.equal(installed.size, published.size, 'Different number of installed versions');
  for (const [id, row] of installed)
    assert.deepEqual(row, published.get(id), 'Version, license or notice changed: ' + id);
  return {
    versions: installed.size,
    installedLocations: local.reduce((sum, row) => sum + row.paths.length, 0),
    releaseLocations: release.reduce((sum, row) => sum + row.paths.length, 0),
  };
}
