import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { checkFeed, collect, stats } from '../../packages/content/src/notices/model.ts';

const folder = resolve('artifacts/notice-center');
const kit = resolve(process.argv[2] || folder + '/kit');
const license = readFileSync('LICENSE', 'utf8');
assert.equal(readFileSync(resolve(kit, 'LICENSE'), 'utf8'), license);
assert.ok(readFileSync(resolve(kit, 'notices/index.html'), 'utf8').includes(license));
if (!process.argv[2])
  assert.ok(readFileSync(resolve(folder, '校园通知中心.html'), 'utf8').includes(license));
const proof = folder + '/proof';
mkdirSync(proof, { recursive: true });
const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const files: Record<string, string> = {};
for (const e of readdirSync(kit, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const full = resolve(e.parentPath, e.name);
  const name = relative(kit, full).replaceAll('\\', '/');
  assert(
    !name.includes('..') &&
      !name.includes('.notice-cache') &&
      !/\.env|\.map$|\.pem$|\.sqlite|\.pdf$/i.test(name),
  );
  const buf = readFileSync(full);
  assert.doesNotMatch(
    buf.toString(),
    /fixture-password|\.work[\\/]|wxid_|xwechat_files|gh[pousr]_[a-z0-9]{28,}|PRIVATE KEY-----|Bearer\s+[a-z0-9]{20,}|[a-z]:[\\/]projects[\\/]|[a-z]:[\\/]users[\\/]/i,
    name,
  );
  files[name] = hash(buf);
}
const head = 'http://127.0.0.1:18861',
  origin = 'http://127.0.0.1:18862',
  base = origin + '/notices/';
const child = spawn(process.execPath, [kit + '/server.mjs', '--demo'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true,
  cwd: folder,
});
const errors: string[] = [],
  calls: string[] = [],
  checks: string[] = [];
child.stderr.on('data', (v) => errors.push(v.toString().slice(0, 300)));
function ok(s: string) {
  checks.push(s);
  console.log('PASS · ' + s);
}
try {
  await new Promise<void>((res, rej) => {
    const t = setTimeout(() => rej(Error('timeout')), 9000);
    child.stdout.on('data', (v) => {
      if (v.toString().includes(base)) {
        clearTimeout(t);
        res();
      }
    });
    child.once('exit', () => {
      clearTimeout(t);
      rej(Error('failed start ' + errors.join(' / ')));
    });
  });
  const feed = await fetch(base + 'feed.json');
  assert.equal(feed.status, 200);
  assert.equal(feed.headers.get('x-notice-refreshing'), '0');
  assert.equal(feed.headers.get('x-notice-failed'), '0');
  assert.equal(feed.headers.get('referrer-policy'), 'no-referrer');
  assert.match(
    feed.headers.get('content-security-policy') || '',
    /frame-ancestors http:\/\/127\.0\.0\.1:18861;/,
  );
  assert.equal(feed.headers.get('set-cookie'), null);
  const tag = feed.headers.get('etag')!;
  assert.equal((await fetch(base + 'feed.json', { headers: { 'If-None-Match': tag } })).status, 304);
  const data = checkFeed(await feed.json()),
    n = collect(data).length;
  const saved = checkFeed(JSON.parse(readFileSync(kit + '/notices/feed.json', 'utf8')));
  assert.deepEqual(saved, data);
  assert(n > 0);
  ok(
    '独立服务可启动 · ' +
      stats(data).units +
      ' 个站点 · ' +
      stats(data).usable +
      ' 个栏目 · ' +
      n +
      ' 条通知 · ETag 回读',
  );
  for (const path of ['embed.css', 'embed.js', 'notice.css', 'notice.js', 'index.html'])
    assert.equal((await fetch(base + path)).status, 200);
  for (const path of [
    'server.mjs',
    'LICENSE',
    'THIRD-PARTY.txt',
    '.notice-cache/latest.json',
    'feed.json?extra=1',
    '%2e%2e%2fserver.mjs',
  ])
    assert.equal((await fetch(base + path)).status, 404);
  assert.equal((await fetch(base + 'feed.json', { method: 'POST' })).status, 403);
  ok('只提供指定静态文件和只读 JSON，拒绝写请求、未登记路径和附加参数');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 396, height: 844 }, locale: 'zh-CN' });
    page.setDefaultTimeout(7000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', async (route) => {
      const req = route.request(),
        u = new URL(req.url());
      if (![head, origin].includes(u.origin)) {
        errors.push('unexpected ' + u.origin);
        await route.abort();
        return;
      }
      if (u.origin === origin) {
        calls.push(u.pathname);
        if (
          req.method() !== 'GET' ||
          req.headers().authorization ||
          req.headers().cookie ||
          req.headers().referer ||
          u.search
        )
          errors.push('private request context');
      }
      await route.continue();
    });
    await page.goto(head + '/');
    await page.locator('[data-dut-notices]').click();
    const frame = page.frameLocator('iframe[title="校园通知"]');
    await frame.locator('.view').first().waitFor();
    await frame.getByRole('searchbox').fill('选课');
    await frame.locator('.view').first().click();
    await frame.getByText('2 个来源', { exact: false }).last().waitFor();
    await page.screenshot({ path: proof + '/kit-demo.png' });
    await frame.locator('#close').click();
    await page.getByRole('button', { name: /返回学院通知/ }).click();
    await page.locator('iframe').waitFor({ state: 'detached' });
    assert.equal(await page.locator('iframe').count(), 0);
    assert.ok(calls.includes('/notices/feed.json'));
    ok('通用示例宿主页打开子页、搜选课、看双来源、返回，未传递登录信息');
    const status = await browser.newPage({ viewport: { width: 380, height: 820 } });
    status.on('pageerror', (e) => errors.push(e.message));
    await status.clock.install();
    let step = 0;
    await status.route('**/notices/feed.json', async (route) => {
      const json = structuredClone(data);
      if (++step > 1) json.channels.www.rows[0].title = '新收录的测试通知仅在此测试有效';
      await route.fulfill({ json, headers: { 'X-Notice-Refreshing': step === 1 ? '1' : '0' } });
    });
    await status.goto(base);
    await status.getByText(/正在更新校方栏目/).waitFor();
    await status.getByRole('searchbox').fill('新收录的测试通知');
    await status.clock.fastForward(16000);
    await status.getByText('新收录的测试通知仅在此测试有效', { exact: true }).waitFor();
    assert.equal(step, 2);
    ok('模拟后台刷新完成后，已打开的列表自动更新，保留搜索词');
    const live = await browser.newPage({ timezoneId: 'America/Los_Angeles' });
    live.on('pageerror', (e) => errors.push(e.message));
    await live.clock.install({ time: new Date('2027-01-07T15:59:00Z') });
    await live.clock.pauseAt(new Date('2027-01-07T15:59:56Z'));
    await live.goto(base);
    await live.getByRole('searchbox').fill('第二十六届大连理工大学大学生程序设计竞赛');
    await live.locator('#modes [data-value="快截止"]').click();
    const row = live.locator('#stream [data-do="open"]').filter({ hasText: '程序设计竞赛' });
    await row.click();
    const date = live.locator('#date');
    assert.equal(await date.inputValue(), '2027-01-07');
    await live.clock.fastForward(5000);
    assert.equal(await date.inputValue(), '2027-01-08');
    await date.fill('2027-01-12');
    await live.clock.fastForward(43200000);
    assert.match(await live.locator('#sheet').innerText(), /报名已截止/);
    assert.equal(await date.inputValue(), '2027-01-12');
    await live.locator('#close').click();
    assert.equal(await row.count(), 0);
    ok('北京时间跨日更新建议日期，正午移出快截止并保留手选日期');
    const exam = await browser.newPage({ timezoneId: 'America/Los_Angeles' });
    exam.on('pageerror', (e) => errors.push(e.message));
    await exam.clock.install({ time: new Date('2027-01-13T07:58:00Z') });
    await exam.clock.pauseAt(new Date('2027-01-13T07:59:58Z'));
    await exam.goto(base);
    await exam.getByRole('searchbox').fill('NCRE');
    await exam.locator('#modes [data-value="快截止"]').click();
    const examRow = exam.locator('#stream [data-do="open"]').filter({ hasText: 'NCRE' });
    await examRow.click();
    assert.match(await exam.locator('#sheet').innerText(), /16:00.*24 小时内/);
    assert.equal(await exam.locator('#date').inputValue(), '2027-01-13');
    await exam.clock.fastForward(3500);
    assert.match(await exam.locator('#sheet').innerText(), /报名已截止/);
    assert.equal(await exam.locator('#date').inputValue(), '');
    await exam.locator('#close').click();
    assert.equal(await examRow.count(), 0);
    ok('等级考试北京时间 16:00 停止建议，缴费只显示相对时限');
    const mcm = await browser.newPage({ acceptDownloads: true, viewport: { width: 360, height: 800 } });
    mcm.on('pageerror', (e) => errors.push(e.message));
    await mcm.clock.setFixedTime(new Date('2026-12-30T06:00:00Z'));
    await mcm.goto(base);
    await mcm.getByRole('searchbox').fill('数学建模竞赛大连');
    await mcm.locator('#stream [data-do="open"]').first().click();
    const keys = new Set();
    for (const step of ['报名', '缴费']) {
      const [file] = await Promise.all([
        mcm.waitForEvent('download'),
        mcm.getByRole('button', { name: '下载' + step + '日历' }).click(),
      ]);
      const content = readFileSync(await file.path(), 'utf8').replace(/\r\n /g, '');
      assert.ok(content.includes('SUMMARY:2027 美赛 · ' + step));
      assert.ok(content.includes('DTSTART;VALUE=DATE:20261231'));
      assert.ok(content.includes('URL:https://chuangxin.dlut.edu.cn/info/1020/17247.htm'));
      const uid = content.match(/^UID:(.+)$/m)?.[1];
      assert.ok(uid);
      keys.add(uid);
      await file.delete();
    }
    assert.equal(keys.size, 2);
    ok('美赛两步骤各下载一份日历，日期一致、标识不同、保留校方来源');
  } finally {
    await browser.close();
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    proof + '/kit-check.json',
    JSON.stringify(
      { checked: new Date().toISOString(), node: process.versions.node, checks, files, errors },
      null,
      2,
    ) + '\n',
  );
} finally {
  if (child.exitCode === null) {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
}
