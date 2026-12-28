import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';

const proof = 'artifacts/cross-platform/proof/';
mkdirSync(proof, { recursive: true });
const results = [];
const host = 'http://127.0.0.1:18861';
const sub = 'http://127.0.0.1:18862';
const app = spawn(process.execPath, ['artifacts/notice-center/kit/server.mjs', '--demo'], {
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});
app.stderr.on('data', (b) => process.stderr.write(b));
try {
  await new Promise((ok, fail) => {
    const id = setTimeout(() => fail(Error('示例服务未就绪')), 12000);
    app.stdout.on('data', (data) => {
      if (data.toString().includes(host + '/')) {
        clearTimeout(id);
        ok();
      }
    });
    app.once('exit', () => {
      clearTimeout(id);
      fail(Error('请检查本机 18861 和 18862 是否空闲。'));
    });
  });
  for (const [engine, width, height] of [
    ['webkit', 390, 844],
    ['firefox', 820, 1080],
    ['chromium', 1366, 880],
  ]) {
    const browser = await { chromium, firefox, webkit }[engine].launch();
    const page = await browser.newPage({
      viewport: { width, height },
      locale: 'zh-CN',
      hasTouch: width < 1100,
    });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    });
    const feed = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      const { origin, pathname } = new URL(req.url());
      if (![host, sub].includes(origin)) errors.push('意外的请求域名');
      if (origin === sub) {
        const h = req.headers();
        if (h.cookie || h.authorization || h.referer?.startsWith(host)) errors.push('带有宿主身份');
        if (pathname === '/notices/feed.json') feed.push(pathname);
      }
    });
    try {
      await page.goto(host + '/');
      await page.locator('[data-dut-notices]').click();
      const frame = page.frameLocator('iframe[title="校园通知"]');
      await frame.locator('.view').first().waitFor();
      await frame.getByRole('searchbox').fill('选课');
      await frame.locator('.view').first().click();
      await frame.getByText('2 个来源', { exact: false }).last().waitFor();
      await page.waitForTimeout(200);
      await page.screenshot({ path: proof + 'embed-' + engine + '.png' });
      await frame.locator('#close').click();
      await page.getByRole('button', { name: /返回学院通知/ }).click();
      await page.locator('iframe').waitFor({ state: 'detached' });
      assert.ok(feed.length);
      assert.deepEqual(errors, []);
      results.push({
        engine,
        version: browser.version(),
        width,
        height,
        opened: true,
        dualSource: true,
        returned: true,
        ok: true,
      });
      console.log('PASS', engine, width, height, '示例平台嵌入 · 选课双来源 · 返回宿主页');
    } catch (error) {
      console.error(engine, error.message.slice(0, 180), errors, feed.length);
      for (const f of page.frames())
        console.error(
          f.url().slice(0, 80),
          await f
            .locator('body')
            .innerText({ timeout: 1500 })
            .then((t) => t.slice(0, 220))
            .catch(() => ''),
        );
      await page.screenshot({ path: proof + 'embed-' + engine + '-failure.png' }).catch(() => {});
      process.exitCode = 1;
    } finally {
      await browser.close();
    }
  }
  writeFileSync(proof + 'embed.json', JSON.stringify(results, null, 2) + '\n');
} finally {
  if (app.exitCode === null && app.signalCode === null) {
    const closed = once(app, 'exit');
    app.kill();
    await closed;
  }
}
