import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSeed } from '../src';
import { sourceRegister } from '../scripts/register';

test('M2 · 来源表与种子一致，登记 23 项及 2 条校方列出入口的依据', () => {
  const seed = loadSeed();
  const register = sourceRegister(seed);
  assert.equal(
    register.split('\n').filter((line) => line.startsWith('| ')).length - 2,
    seed.sources.length,
  );
  for (const source of seed.sources) {
    const line = register.split('\n').find((row) => row.startsWith(`| ${source.id} |`));
    assert.ok(line);
    assert.ok(line.includes(source.url));
    assert.ok(line.includes(source.publisher));
    assert.ok(line.includes(source.checkedAt));
    if (source.referenceUrl) assert.ok(line.includes(source.referenceUrl));
  }
  assert.equal((register.match(/列出入口的出处/g) ?? []).length, 2);
});

test('M2 · 登记表转义文本，不把标题解释为 Markdown 链接或 HTML', () => {
  const seed = loadSeed();
  seed.sources[0].title = '[伪链接](bad)\n<script>example</script>|一列';
  const register = sourceRegister(seed);
  assert.ok(!register.includes('[伪链接](bad)'));
  assert.ok(!register.includes('<script>'));
  assert.ok(register.includes('&lt;script&gt;'));
  assert.ok(register.includes('\\|一列'));
});
