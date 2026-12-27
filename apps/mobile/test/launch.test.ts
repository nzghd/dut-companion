import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSeed } from '@dut/content';
import { browserLauncher } from '../src/platform/policy';
import { repository } from '../src/platform/versions';

const source = loadSeed().sources.find((s) => s.id === 'mcm27')!;
test('M1 · 原文跳转没有报名语义，离线不发出浏览请求，失败可恢复', async () => {
  const calls: string[] = [];
  let online = false;
  const launcher = browserLauncher({
    async online() {
      return online;
    },
    async panel(url) {
      calls.push(url);
    },
    async external() {
      throw Error('private details must not escape');
    },
    async copy() {
      throw Error('access denied');
    },
  });
  assert.match(await launcher.open(source), /离线/);
  assert.deepEqual(calls, []);
  online = true;
  assert.match(await launcher.open(source), /若网页未加载/);
  assert.deepEqual(calls, [source.url]);
  assert.match(await launcher.open(source, true), /^无法打开网页/);
  assert.match(await launcher.copyLink(source), /手动复制/);
});
test('M1 · 应用内容版本与个人存储分离，断网可读，二次加载无需写入', () => {
  let body: string | null = null;
  let writes = 0;
  const repo = repository({
    read: () => body,
    write(v) {
      body = v;
      writes++;
    },
  });
  assert.equal(repo.load().seed.sources.length, 23);
  assert.equal(repo.load().seed.sources.length, 23);
  assert.equal(writes, 1);
});
