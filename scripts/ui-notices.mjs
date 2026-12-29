import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const proof = 'artifacts/notice-center/proof';
await mkdir(proof, { recursive: true });
for (const [label, options] of [
  ['390', { width: 390, height: 844 }],
  ['320', { width: 320, height: 693, dark: true, scale: 1.25 }],
  ['430', { width: 430, height: 890 }],
]) {
  const { page, click, id, tap, state, see, note, finish, ctx } = await openUI('notices/' + label, {
    ...options,
    serviceWorker: true,
    at: '2026-12-28T07:50:00Z',
  });
  let failure;
  const outside = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:'))
      outside.push(new URL(r.url()).host);
  });
  const snap = async (name) => {
    await page.waitForTimeout(350);
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll('[role=button],[role=checkbox],input,[data-testid="page-title"]')]
        .filter((el) => {
          if (el.closest('[aria-hidden=true]')) return false;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return false;
          for (let parent = el.parentElement; parent; parent = parent.parentElement)
            if (
              ['scroll', 'auto'].includes(getComputedStyle(parent).overflowX) &&
              parent.scrollWidth > parent.clientWidth + 1
            )
              return false;
          return r.left < -1 || r.right > window.innerWidth + 1;
        })
        .map((x) => x.getAttribute('aria-label') || x.innerText),
    );
    assert.deepEqual(overflow, [], name + ' overflow');
    await page.screenshot({ path: proof + '/app-' + name + '-' + label + '.png' });
  };
  const prefs = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('dut-notices:prefs-v1') || 'null'));
  const back = () => click('返回');
  try {
    await see('开始使用');
    await click('凌水');
    await click('开始使用');
    await id('home-notices').waitFor();
    await snap('home');
    await tap('home-notices');
    await id('notice-result-0').waitFor();
    await snap('list');
    await tap('notices-filter');
    await page.getByLabel('入学年级', { exact: true }).fill('2024');
    await click(/^查看 \d+ 条$/);
    await see('2024级');
    await snap('grade');
    await click('清除来源筛选');
    await id('search-input').fill('选课');
    await see('等 2 个来源');
    await tap('notice-result-0');
    await see('合并来源');
    await snap('detail');
    const heading = await id('notice-heading').innerText();
    assert.ok(heading.includes('选课'));
    await tap('notice-star');
    await tap('notice-follow-0');
    assert.ok((await prefs()).saved.length >= 1 && (await prefs()).follows.length === 1);
    await tap('notice-plan');
    await see('新建计划');
    await snap('editor');
    assert.equal(
      await page.getByLabel('计划名称', { exact: true }).inputValue(),
      heading.slice(0, 100),
    );
    await click('保存计划');
    await see('查看计划');
    assert.equal((await state()).tasks.length, 1);
    await tap('notice-plan');
    await see('计划详情');
    await click('返回来源详情');
    await see('合并来源');
    await back();
    assert.equal(await id('search-input').inputValue(), '选课');
    await tap('notice-mode-已收藏');
    await id('notice-result-0').waitFor();
    await tap('notice-mode-未读');
    await see('当前条件下没有通知');
    await tap('notice-mode-最新');
    await id('search-input').fill('数学建模竞赛大连');
    await tap('notice-result-0');
    await see('已核对的校方事项');
    await snap('known');
    await tap('notice-plan');
    await id('add-mcm27-pay').waitFor();
    await back();
    await back();
    await back();
    await id('search-input').fill('选课');
    await tap('results-notices');
    assert.equal(await id('search-input').inputValue(), '选课');
    note('PASS · 主页与搜索入口、筛选、来源合并、已读、收藏、关注、校区复核、计划双向跳转');
    await ctx.setOffline(true);
    await page.reload();
    await id('home-notices').waitFor();
    await tap('tab-Mine');
    await click('我的收藏');
    await tap('saved-notice-0');
    await see(heading);
    await back();
    await back();
    await click('最近浏览');
    await id('saved-notice-0').waitFor();
    await back();
    await tap('tab-Home');
    await tap('home-notices');
    await tap('notice-mode-已收藏');
    await tap('notice-result-0');
    await see(heading);
    await tap('notice-plan');
    await see('计划详情');
    assert.equal((await state()).tasks.length, 1);
    await back();
    await back();
    await tap('notice-settings');
    await see('我的关注');
    await snap('sources');
    await page.getByLabel('搜索发布单位或栏目', { exact: true }).fill('数学科学');
    await see('数学科学学院');
    await tap('notice-clear');
    await tap('notice-clear-confirm');
    await back();
    await see('还没有收藏通知');
    assert.equal((await state()).tasks.length, 1);
    assert.equal(await prefs(), null);
    await back();
    await tap('home-notices');
    await tap('notice-result-0');
    await tap('notice-star');
    await back();
    await back();
    await tap('tab-Mine');
    await click('隐私与数据清除');
    await click(/清除全部个人记录/);
    await click('确认清除');
    await see('开始使用');
    assert.equal(await prefs(), null);
    assert.deepEqual(outside, []);
    note('PASS · 离线重启、原计划防重、来源查找、清除通知保留日程、全局清除、无外连');
  } catch (e) {
    failure = e;
  }
  await finish(failure);
}
