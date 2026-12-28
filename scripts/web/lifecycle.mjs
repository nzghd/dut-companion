import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from '../../artifacts/cross-platform/web/serve.mjs';

const root = path.resolve('artifacts/cross-platform');
const proof = path.join(root, 'proof');
fs.mkdirSync(proof, { recursive: true });
const browser = await chromium.launch();
const checks = [];
const mark = (label) => {
  checks.push(label);
  console.log('PASS', label);
};
let server;
try {
  const local = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' });
  const remote = [],
    errors = [];
  local.on('request', (r) => {
    if (/^https?:/.test(r.url())) remote.push(r.url());
  });
  local.on('pageerror', (err) => errors.push(err.message));
  await local.goto(pathToFileURL(path.join(root, '大工同行_离线体验.html')).href);
  await local.getByRole('button', { name: '跳过，直接进入', exact: true }).click();
  await local.getByTestId('side-navigation').waitFor();
  await local.getByTestId('tab-Library').click();
  await local.getByRole('button', { name: '资料库', exact: true }).click();
  await local.getByLabel('资料库搜索', { exact: true }).fill('IP计算');
  await local.getByText('4 条资料', { exact: false }).first().waitFor();
  await local.getByRole('button', { name: '返回', exact: true }).click();
  await local.getByTestId('tab-Home').click();
  await local.getByTestId('home-scroll').waitFor();
  await local.setViewportSize({ width: 390, height: 844 });
  await local.getByTestId('side-navigation').waitFor({ state: 'hidden' });
  await local.reload();
  await local.getByTestId('home-scroll').waitFor();
  assert.deepEqual(remote, []);
  assert.deepEqual(errors, []);
  await local.close();
  mark('双击单文件 HTML 可切换宽窄屏，读资料并保留本地记录，无网络请求');

  // Serve a fresh copy on an ephemeral loopback port so the distributed site stays byte-identical.
  fs.mkdirSync('.work', { recursive: true });
  const folder = fs.mkdtempSync(path.resolve('.work/web-update-test-'));
  fs.cpSync(path.join(root, 'web/site'), folder, { recursive: true });
  const host = await preview({ root: folder, prefix: '/demo/' });
  server = host.server;
  const ctx = await browser.newContext({ locale: 'zh-CN' });
  const page = await ctx.newPage();
  await page.goto(host.url);
  await page.getByRole('button', { name: '凌水', exact: true }).click();
  await page.getByRole('button', { name: '开始使用', exact: true }).click();
  await page.getByTestId('home-scroll').waitFor();
  await page.waitForFunction(() => document.documentElement.dataset.dutCache === 'ready');
  const task = '下周复习数据库';
  await page.getByRole('button', { name: '新建计划', exact: true }).click();
  await page.getByLabel('计划名称', { exact: true }).fill(task);
  await page.getByRole('button', { name: '今天', exact: true }).click();
  await page.getByRole('button', { name: '保存计划', exact: true }).click();
  await page.getByText(task, { exact: true }).first().waitFor();
  const first = await page.evaluate(async () => {
    await caches.open('independent-cache');
    const keys = await caches.keys();
    return keys.find((k) => k.startsWith('dut-static:'));
  });
  assert(first);
  const batch = await page.evaluate(async () => {
    await fetch('./index.html?test=private');
    await fetch('./index.html', { method: 'POST', body: 'test-only' });
    await fetch('./custom.json');
    const names = (await caches.keys()).filter((k) => k.startsWith('dut-static:'));
    const requests = await (await caches.open(names[0])).keys();
    return requests.map((req) => req.url);
  });
  assert(!batch.some((url) => url.includes('private') || url.includes('custom')));
  mark('缓存限定于本站静态清单，查询参数、提交内容及其他路径不入缓存');
  const workerPath = path.join(folder, 'sw.js'),
    worker = fs.readFileSync(workerPath, 'utf8');
  const icon = path.join(folder, 'icon-180.png'),
    original = fs.readFileSync(icon);
  const version = (value) => worker.replace(/const build="[a-f0-9]+";/, 'const build="' + value + '";');
  const update = async () => {
    return page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const changed = new Promise((resolve) => {
        reg.addEventListener(
          'updatefound',
          () => {
            const sw = reg.installing;
            sw.addEventListener('statechange', () => {
              if (['installed', 'redundant'].includes(sw.state)) resolve(sw.state);
            });
          },
          { once: true },
        );
        setTimeout(() => resolve('timeout'), 25000);
      });
      await reg.update();
      return changed;
    });
  };
  fs.writeFileSync(icon, Buffer.from('incomplete'));
  fs.writeFileSync(workerPath, version('broken'));
  assert.equal(await update(), 'redundant');
  assert.deepEqual(
    (await page.evaluate(() => caches.keys())).sort(),
    [first, 'independent-cache'].sort(),
  );
  await page.reload();
  await page.getByTestId('home-scroll').waitFor();
  mark('更新文件不完整时拒绝切换，旧版继续工作');
  fs.writeFileSync(icon, original);
  fs.writeFileSync(workerPath, version('verified'));
  assert.equal(await update(), 'installed');
  await page.waitForFunction(() => document.documentElement.dataset.dutCache === 'waiting');
  assert((await page.evaluate(() => caches.keys())).includes(first));
  await page.close();
  const other = await ctx.newPage();
  await other.goto(host.url);
  await other.waitForFunction(() => document.documentElement.dataset.dutCache === 'ready');
  await other.getByTestId('home-scroll').waitFor();
  await other.getByText('凌水校区', { exact: true }).first().waitFor();
  await other.getByText(task, { exact: true }).first().waitFor();
  const keys = await other.evaluate(() => caches.keys());
  assert.deepEqual(keys.sort(), ['dut-static:' + host.url + ':verified', 'independent-cache'].sort());
  mark('关闭旧窗口后完整切换，计划、校区偏好与其他应用缓存不受影响');
  fs.writeFileSync(path.join(proof, 'lifecycle.json'), JSON.stringify(checks, null, 2) + '\n');
  await ctx.close();
} finally {
  server?.close();
  await browser.close();
}
