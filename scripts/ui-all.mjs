import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const batch = process.env.EVIDENCE_DIR || 'test-' + new Date().toISOString().replace(/[:.]/g, '-');
if (!/^[a-zA-Z0-9_-]+$/.test(batch)) throw Error('请使用简短的报告目录名');
mkdirSync(path.join('docs/evidence', batch), { recursive: true });
for (const suite of ['m1', 'm2', 'm3', 'edge', 'contests', 'materials', 'shelf-navigation', 'tutor', 'student-review']) {
  const result = spawnSync(process.execPath, ['scripts/ui-' + suite + '.mjs'], {
    env: {
      ...process.env,
      STAGE: batch + '/' + suite,
      RECORD: suite === 'm1' && process.env.RECORD === '1' ? '1' : '0',
    },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}
if (!process.exitCode) console.log('Browser regression passed, see docs/evidence/' + batch);
