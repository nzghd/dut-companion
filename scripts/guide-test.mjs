// Offline interaction tests independent from the generation logic.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const file = 'docs/数据如何接入.html';
const dir = 'docs/evidence/official/';
const sha = (path) => createHash('sha256').update(fs.readFileSync(path)).digest('hex');
const periods = {
  lingshui: '15:35 – 16:20',
  panjin: '15:20 – 16:05',
  kaifaqu: '15:10 – 15:55',
  unknown: '请先选择校区',
};
const calendar = {
  '2026-12-27': '第一学期 · 第 17 周',
  '2026-12-28': '第一学期 · 第 18 周',
  '2026-12-31': '第一学期 · 第 18 周',
  '2027-01-01': '第一学期 · 第 18 周',
  '2027-01-11': '寒假',
  '2027-02-22': '第二学期 · 第 1 周',
  '2027-06-21': '第三学期 · 第 1 周',
  '2028-01-01': '校历待更新',
};
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || undefined,
  headless: true,
});
const report = {
  file,
  sha256: sha(file),
  browser: browser.version(),
  input: sha(dir + 'verified.json'),
  variants: [],
};
try {
  for (const [width, height, colorScheme, name] of [
    [1240, 900, 'light', 'desktop'],
    [360, 800, 'dark', 'phone'],
    [320, 640, 'light', 'small'],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      locale: 'zh-CN',
      colorScheme,
      offline: true,
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    const errors = [],
      external = [];
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 120));
    });
    page.on('request', (r) => {
      if (r.url().startsWith('http')) external.push(new URL(r.url()).hostname);
    });
    const read = (id) => page.locator('#' + id).innerText();
    const changeCampus = (id) => page.locator('[data-campus="' + id + '"]').click();
    const changeDay = (day) => page.locator('#date').selectOption(day);
    const buttons = page.locator('#actions button');
    const noOverflow = async () =>
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            Array.from(document.querySelectorAll('button,select')).every(
              (x) => x.scrollWidth <= x.clientWidth + 1,
            ),
        ),
        String(width),
      );
    try {
      await page.goto(pathToFileURL(file).href);
      assert.deepEqual(errors, []);
      assert.equal(await buttons.count(), 2);
      assert.equal(await page.locator('#campus button').count(), 4);
      assert.equal(await page.locator('#date option').count(), 8);
      assert.equal(
        await page.locator('body').evaluate((b) => getComputedStyle(b).backgroundColor),
        'rgb(255, 255, 255)',
      );
      assert.equal(await page.locator('header img').evaluate((x) => x.naturalWidth > 100), true);
      const image = dir + 'guide-' + name + '.png';
      await page.screenshot({ path: image, fullPage: true });
      const urls = await page.locator('a').evaluateAll((links) => links.map((a) => a.href));
      assert.equal(urls.length, 5);
      assert(urls.every((s) => /^https:\/\/(www|its|chuangxin)\.dlut\.edu\.cn\//.test(s)));
      let checked = 0,
        allowed = 0;
      for (const [campus, period] of Object.entries(periods)) {
        await changeCampus(campus);
        assert.equal(await read('period'), period);
        for (const [day, expected] of Object.entries(calendar)) {
          await changeDay(day);
          const eligible = ['lingshui', 'panjin'].includes(campus) && day <= '2026-12-31';
          const reason = await read('reason');
          assert.equal(await read('calendar'), expected);
          for (const btn of await buttons.all()) assert.equal(await btn.isEnabled(), eligible);
          if (day === '2026-12-31') assert(reason.includes('今日截止，具体时间见原文'));
          if (day > '2026-12-31') assert(reason.includes('已过期'));
          if (campus === 'kaifaqu') assert(reason.includes('另行通知'));
          if (campus === 'unknown' && day <= '2026-12-31') assert(reason.includes('请确认适用校区'));
          await noOverflow();
          checked++;
          if (eligible) allowed++;
        }
      }
      assert.equal(checked, 32);
      assert.equal(allowed, 6);
      await changeCampus('panjin');
      await changeDay('2026-12-31');
      await buttons.nth(0).click();
      assert(await buttons.nth(0).isDisabled());
      await buttons.nth(1).click();
      await changeDay('2027-01-01');
      await changeCampus('kaifaqu');
      assert((await read('count')).includes('2 项'));
      assert.deepEqual(await buttons.allInnerTexts(), ['已加入', '已加入']);
      await noOverflow();
      await page.locator('#reset').click();
      assert.deepEqual(await buttons.allInnerTexts(), ['已归档', '已归档']);
      await changeCampus('lingshui');
      await changeDay('2026-12-27');
      await buttons.nth(0).click();
      await page.reload();
      assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
      assert.equal(await read('count'), '演示不会写入你的日历。');
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      report.variants.push({
        width,
        height,
        colorScheme,
        offline: true,
        checked,
        allowed,
        errors,
        external,
        image,
        imageSha256: sha(image),
        adoptsNoAccountData: true,
        storageEmpty: true,
        passed: true,
      });
      console.log(
        name,
        checked,
        'cases,',
        allowed,
        'eligible, reload clears demo, zero external requests',
      );
    } finally {
      await ctx.close();
    }
  }
  fs.writeFileSync(dir + 'guide-verification.json', JSON.stringify(report, null, 2) + '\n');
} finally {
  await browser.close();
}
