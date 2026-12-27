import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { readAndCheck, reportError, seedPath } from './report';
import { sourceRegister } from './register';

try {
  const seed = readAndCheck(seedPath);
  const base = 'packages/content/dist';
  mkdirSync(base, { recursive: true });
  const target = `${base}/campus-v${seed.schemaVersion}-${seed.asOf}.json`;
  const registerPath = 'packages/content/SOURCES.md';
  const outputs = [
    [target, JSON.stringify(seed) + '\n'],
    [registerPath, sourceRegister(seed)],
  ];
  for (const [file, body] of outputs) {
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, body, 'utf8');
    renameSync(temp, file);
  }
  console.log(`写入校验后的离线包 ${target} 及来源表 ${registerPath}`);
} catch (error) {
  reportError(error);
}
