import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ContentError, validateSeed } from '../src/validation';
import type { Seed } from '@dut/domain';

export function readAndCheck(path: string): Seed {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(resolve(path), 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw new ContentError(['[root] $ · 文件不可读或 JSON 语法不正确']);
  }
  const seed = validateSeed(raw);
  console.log(
    JSON.stringify(
      {
        valid: true,
        schemaVersion: seed.schemaVersion,
        asOf: seed.asOf,
        sources: seed.sources.length,
        official: seed.sources.filter((s) => s.kind === 'official').length,
        community: seed.sources.filter((s) => s.kind === 'community').length,
        guides: seed.guides.length,
        steps: seed.guides.reduce((n, g) => n + g.steps.length, 0),
        courses: seed.courses.length,
        folders: seed.courses.reduce((n, c) => n + c.sourceFolders.length, 0),
        deadlines: seed.deadlines.length,
        windows: seed.calendar.windows.length,
        breaks: seed.calendar.breaks.length,
      },
      null,
      2,
    ),
  );
  return seed;
}

export const seedPath = 'packages/content/dut-campus.seed.json';
export function reportError(error: unknown) {
  console.error(
    error instanceof ContentError ? error.message : '内容检查或写入失败，请确认工作区路径和权限。',
  );
  process.exitCode = 1;
}
