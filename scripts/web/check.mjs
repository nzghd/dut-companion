import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, webkit, firefox } from 'playwright-core';
import { preview } from '../../artifacts/cross-platform/web/serve.mjs';
import { sample } from '../ios/fixture.mjs';

const out = 'artifacts/cross-platform/proof/';
assert.equal(fs.readFileSync('artifacts/cross-platform/web/LICENSE', 'utf8'), fs.readFileSync('LICENSE', 'utf8'));
fs.mkdirSync(out, { recursive: true });
const cases = [
  ['webkit', 'phone', 390, 844],
  ['chromium', 'desktop', 1366, 880],
  ['firefox', 'tablet', 810, 1080],
  ['webkit', 'wide-tablet', 1180, 820],
  ['chromium', 'small', 320, 640],
  ['firefox', 'laptop', 1280, 768],
];
const results = [];
async function run([engine, label, width, height], i) {
  const prefix = i % 2 === 0 ? '/dut-companion/' : '/';
  const { server, url } = await preview({ prefix });
  const browser = await { chromium, webkit, firefox }[engine].launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    hasTouch: width < 1200,
    colorScheme: label === 'small' ? 'dark' : 'light',
  });
  const page = await context.newPage();
  const log = { engine, version: browser.version(), label, width, height, prefix, checks: [] };
  results.push(log);
  const mark = (v) => {
    log.checks.push(v);
    console.log('PASS', label, v);
  };
  const errors = [];
  const foreign = [];
  const failed = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 210)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 260));
  });
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(url))
      foreign.push(new URL(r.url()).pathname.slice(0, 130));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.status() + ' ' + r.url().slice(0, 100));
  });
  page.setDefaultTimeout(12500);
  const btn = (name) => page.getByRole('button', { name, exact: true }).first();
  const click = (name) => btn(name).click();
  const id = (name) => page.getByTestId(name).filter({ visible: true }).first();
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const see = (text) =>
    page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor();
  const shot = async (key) => {
    await page.waitForTimeout(250);
    const clipped = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const items = [...document.querySelectorAll('[role="button"],input,textarea')].filter((el) => {
        const r = el.getBoundingClientRect();
        // A horizontal topic strip scrolls within the viewport by design.
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (
            /^(auto|scroll)$/.test(getComputedStyle(p).overflowX) &&
            p.scrollWidth > p.clientWidth + 1
          ) {
            const rect = p.getBoundingClientRect();
            if (rect.left >= -1 && rect.right <= width + 1) return false;
          }
        }
        return (
          r.width > 0 &&
          r.height > 0 &&
          r.bottom > 0 &&
          r.top < innerHeight &&
          el.closest('[aria-hidden=true]') === null &&
          (r.left < -1 || r.right > width + 1)
        );
      });
      return items.map((el) => el.getAttribute('aria-label') ?? el.tagName).slice(0, 6);
    });
    await page.screenshot({ path: out + label + '-' + key + '.png' });
    assert.deepEqual(clipped, [], label + ' ' + key + ' 控件水平溢出 ' + clipped.join(','));
  };
  const ready = () =>
    page.waitForFunction(() => document.documentElement.dataset.dutCache === 'ready', undefined, {
      timeout: 30000,
    });
  const nav = async (name) => {
    await id('tab-' + name).click();
  };
  const plan = '复习计算机网络';
  try {
    assert.equal((await fetch(url + '.env')).status, 404);
    const manifest = await (await fetch(url + 'manifest.webmanifest')).json();
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    for (const icon of manifest.icons) assert.equal((await fetch(new URL(icon.src, url))).status, 200);
    await page.goto(url);
    await click('凌水');
    await click('开始使用');
    await id('home-scroll').waitFor();
    await ready();
    const info = await page.evaluate(async () => {
      const scope = (await navigator.serviceWorker.ready).scope;
      const keys = await caches.keys();
      const list = await (
        await caches.open(keys.find((k) => k.startsWith('dut-static:' + scope + ':')))
      ).keys();
      return {
        scope,
        urls: list.map((req) => req.url),
        images: [...document.images].filter((el) => el.complete && el.naturalWidth > 0).length,
      };
    });
    assert.equal(info.scope, url);
    assert(info.urls.every((s) => s.startsWith(url) && !s.includes('?')));
    assert(
      info.urls.includes(url + 'dut-reader.js') && info.urls.some((s) => s.includes('campus-scenes')),
    );
    log.precachedFiles = info.urls.length;
    assert(info.images > 0, '插画未加载');
    assert.equal(await id('side-navigation').count(), width >= 960 ? 1 : 0);
    mark('清单、图标、离线缓存和响应式导航');
    await click('新建计划');
    await field('计划名称').fill(plan);
    await click('今天');
    await click('保存计划');
    await see(plan);
    await shot('home');
    await page.getByText(plan, { exact: true }).filter({ visible: true }).first().click();
    await see('网页版不发送系统提醒');
    const download = page.waitForEvent('download');
    await click('导出日历文件');
    const ics = await download;
    assert.equal(ics.suggestedFilename(), 'dut-plan.ics');
    const body = fs.readFileSync(await ics.path(), 'utf8');
    assert(body.includes('SUMMARY:' + plan + '\r\n') && body.includes('DTSTART;VALUE=DATE:'));
    assert(!body.includes('VALARM'));
    await click('返回');
    await see('近期安排');
    mark('单条日历文件下载和内容核对');
    // Scroll restoration can finish after the search field has received focus.
    // Reproduce a late scroll during an English-to-Chinese keyboard switch.
    const search = field('全局搜索');
    await search.click();
    await page.keyboard.type('IP');
    await id('home-scroll').dispatchEvent('scroll');
    await page.waitForTimeout(180);
    assert.equal(await search.evaluate((el) => el === document.activeElement), true, '滚动后失去搜索焦点');
    await page.keyboard.insertText('计算');
    assert.equal(await search.inputValue(), 'IP计算');
    await see('学习资料 · 4');
    await field('全局搜索').fill('');
    await nav('Library');
    await see('课程包');
    await shot('library');
    await click('资料库');
    await field('资料库搜索').fill('线代往年题');
    await see('暂未收录这门课的历年真题');
    assert.equal(page.url(), url);
    const exposed = await page.evaluate(() => JSON.stringify(history.state));
    assert(!exposed.includes('线代') && !exposed.includes(plan) && !exposed.includes('routes'));
    await page.evaluate(() => history.back());
    await see('课程包');
    await page.evaluate(() => history.forward());
    await field('资料库搜索').waitFor();
    await click('返回');
    await see('课程包');
    mark('新建计划、搜索、资料库和浏览器前进返回');
    await nav('Guides');
    await id('guide-recommend').waitFor();
    await nav('Calendar');
    await see(plan);
    await nav('Mine');
    await see('离线内容已就绪');
    await id('web-access').waitFor();
    await nav('Home');
    await id('home-notices').click();
    await field('搜索校园通知').fill('选课');
    await see('选课');
    await shot('notices');
    await click('综合通知');
    await click('全部主题');
    await click('返回');
    await see('近期安排');
    if (width >= 960) {
      await id('shortcut-Services').click();
      await id('page-title').waitFor();
      await click('返回');
      await see('近期安排');
    }
    await page.setViewportSize({ width: width >= 960 ? 390 : 1152, height: 800 });
    await (width >= 960
      ? id('side-navigation').waitFor({ state: 'hidden' })
      : id('side-navigation').waitFor());
    await see(plan);
    await page.setViewportSize({ width, height });
    await see(plan);
    mark('五栏、通知搜索、横竖屏切换');
    // Stop our unique loopback server. A successful reload cannot hit the origin.
    server.close();
    server.closeAllConnections();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    await see(plan);
    await nav('Library');
    await see('计算机网络');
    await nav('Home');
    await click('找比赛');
    await field('比赛搜索').fill('ACM');
    await see('第 26 届大工大学生程序设计竞赛');
    await field('比赛搜索').fill('');
    await click('按 PDF 找比赛');
    const chooser = page.waitForEvent('filechooser');
    await click('选择 PDF');
    await (
      await chooser
    ).setFiles({ name: 'sample-contest.pdf', mimeType: 'application/pdf', buffer: await sample() });
    await see('候选记录');
    await see('MCM/ICM');
    await see('关联 1 条');
    await shot('offline-import');
    mark('停服重载、计划持久化、离线资料、赛事检索及本地 PDF 识别');
    assert.deepEqual(foreign, []);
    assert.deepEqual(failed, []);
    assert.deepEqual(errors, []);
    mark('无意外联网、脚本异常或资源加载错误');
    log.ok = true;
  } catch (error) {
    log.ok = false;
    log.error = error.message.slice(0, 420);
    console.error(
      'FAIL',
      label,
      log.error,
      errors,
      failed,
      foreign,
      await page.evaluate(() => document.body.innerText.slice(-305)).catch(() => ''),
    );
    await page.screenshot({ path: out + label + '-failure.png' }).catch(() => {});
    process.exitCode = 1;
  } finally {
    if (server.listening) server.close();
    await browser.close();
    fs.writeFileSync(out + 'web.json', JSON.stringify(results, null, 2) + '\n');
  }
}
// Keep local cross-browser checks within a single browser process group.
for (const [index, profile] of cases.entries()) await run(profile, index);
