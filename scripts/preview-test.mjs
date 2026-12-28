import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const file = 'artifacts/大工同行_白底蓝色.html';
const body = fs.readFileSync(file);
const aliases = ['artifacts/大工同行_蓝色版.html', 'artifacts/大工同行_离线交互预览.html'];
for (const alias of aliases) assert(body.equals(fs.readFileSync(alias)));
for (const color of ['#6831A4', '#CFA8FF']) assert(!body.includes(color));
const light = 'rgb(20, 89, 186)',
  dark = 'rgb(141, 191, 255)';
const out = 'docs/evidence/campus-ui/preview/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || undefined,
  headless: true,
});
const log = {
  sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  engine: browser.version(),
  source: 'local file://, no HTTP server',
  variants: [],
};
try {
  for (const [width, height, colorScheme, label, target] of [
    [1240, 920, 'light', 'light', aliases[1]],
    [360, 800, 'dark', 'dark', aliases[0]],
    [1440, 900, 'dark', 'desktop-dark', file],
  ]) {
    const url = pathToFileURL(target).href;
    const errors = [];
    const external = [];
    const ctx = await browser.newContext({
      viewport: { width, height },
      colorScheme,
      locale: 'zh-CN',
      offline: true,
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 250));
    });
    page.on('pageerror', (err) => errors.push(err.message.slice(0, 250)));
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.protocol.startsWith('http')) external.push(u.hostname);
    });
    const id = (k) => page.getByTestId(k).filter({ visible: true }).first();
    const text = (t) => page.getByText(t, { exact: false }).filter({ visible: true }).first().waitFor();
    const tap = (k) => id(k).click();
    const click = (t) =>
      page.getByRole('button', { name: t, exact: true }).filter({ visible: true }).first().click();
    const shot = async (view) => {
      await page.waitForTimeout(300);
      return page.screenshot({ path: out + label + '-' + view + '.png' });
    };
    try {
      await page.goto(url);
      await page.getByRole('button', { name: '凌水', exact: true }).waitFor();
      await shot('welcome');
      assert.equal(await page.locator('#boot-note').isVisible(), false);
      await click('凌水');
      await click('开始使用');
      await id('search-input').waitFor();
      await id('coast-art').waitFor();
      const readAccent = () =>
        id('campus').evaluate((button) => {
          const text = [...button.querySelectorAll('*')].find(
            (el) =>
              el.childNodes.length === 1 &&
              el.firstChild.nodeType === 3 &&
              el.textContent.includes('凌水校区'),
          );
          return text && getComputedStyle(text).color;
        });
      const initialAccent = await readAccent();
      assert.equal(initialAccent, light);
      const paper = await shot('initial');
      const pixels = await sharp(paper).removeAlpha().raw().toBuffer();
      const frequency = [0, 0, 0, 0];
      const palette = [0xffffff, 0xf2f6fc, 0x1459ba, 0x0c1420];
      for (let i = 0; i < pixels.length; i += 3) {
        const idx = palette.indexOf(pixels.readUIntBE(i, 3));
        if (idx >= 0) frequency[idx]++;
      }
      assert(frequency[0] > width * height * (width > 600 ? 0.6 : 0.1));
      assert(frequency[1] > 5000 && frequency[2] > 40 && frequency[3] < 80);
      if (width > 600) assert.equal(pixels.readUIntBE(0, 3), 0xffffff);
      const theme = async (name, stored) => {
        await tap('tab-Mine');
        await click(name);
        await page.waitForFunction(
          (v) => JSON.parse(localStorage.getItem('dut-companion:personal')).state.theme === v,
          stored,
        );
        await page.reload();
        await id('search-input').waitFor();
      };
      if (label === 'dark') await theme('深色', 'dark');
      if (label === 'desktop-dark') {
        await theme('跟随系统', 'system');
        assert.equal(await readAccent(), dark);
        await theme('浅色', 'light');
      }
      const accent = await readAccent();
      assert.equal(accent, label === 'dark' ? dark : light);
      await shot('today');
      await id('search-input').fill('线代');
      await tap('link-course:linear');
      await tap('favorite');
      await click('保存 PDF');
      await page.waitForFunction(() =>
        JSON.parse(localStorage.getItem('dut-companion:personal')).state.files.includes('linear'),
      );
      await click('预览 PDF');
      await text('原创复习卡');
      await page.waitForFunction(() =>
        Array.from(document.images).some((x) => x.naturalWidth === 1050 && x.naturalHeight === 1540),
      );
      await shot('pdf');
      await page.reload();
      await id('search-input').waitFor();
      assert.equal(await readAccent(), accent);
      await tap('tab-Library');
      await tap('course-linear');
      await text('已收藏');
      await click('返回');
      await click('练习室');
      await click('AI 辅导设置');
      await text('当前是离线预览');
      assert.equal(await page.getByLabel('API 密钥', { exact: true }).count(), 0);
      await click('返回');
      await page
        .getByLabel('搜索练习', { exact: true })
        .filter({ visible: true })
        .first()
        .fill('计网 IP');
      await tap('link-study:practice-ip');
      await click('查看例题解析');
      await text('共 62 个');
      await shot('offline-practice');
      await click('返回');
      await click('返回');
      await tap('tab-Guides');
      await tap('guide-start');
      await text('找对应报到须知');
      await click('返回');
      await tap('tab-Calendar');
      await click('新建计划');
      await page.getByLabel('计划名称', { exact: true }).fill('整理目录');
      await click('保存计划');
      await text('整理目录');
      await tap('tab-Mine');
      await click('下载管理');
      await text('原创 PDF');
      const summary = await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('dut-companion:personal')).state;
        return [s.files.length, s.favorites.length, s.tasks.length];
      });
      assert.deepEqual(summary, [1, 1, 1]);
      assert.deepEqual(external, []);
      assert.deepEqual(errors, []);
      log.variants.push({
        width,
        height,
        colorScheme,
        checkedFile: target,
        initialAccent,
        initialPixels: {
          white: frequency[0],
          page: frequency[1],
          blue: frequency[2],
          night: frequency[3],
        },
        selected: label === 'dark' ? 'dark' : 'light',
        accent,
        offline: true,
        studyExampleAndDisabledApi: true,
        errors,
        external,
        afterReloadPlusPlan: summary,
        passed: true,
      });
      console.log(
        width,
        colorScheme,
        'offline file, five pages, search, saved card, favorite, restart and plan passed',
      );
    } catch (err) {
      console.log('errors', errors.slice(0, 4));
      console.log((await page.locator('body').innerText()).slice(-450));
      await shot('failure');
      throw err;
    } finally {
      await ctx.close();
    }
  }
  fs.writeFileSync(out + 'verified.json', JSON.stringify(log, null, 2) + '\n');
} finally {
  await browser.close();
}
