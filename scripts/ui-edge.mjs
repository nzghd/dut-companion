import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { ctx, page, click, btn, shot, id, tap, see, state, note, finish } = await openUI(
  process.env.STAGE || 'Edge',
  { width: 360, height: 680, scale: 1.3, zone: 'Pacific/Honolulu' },
);
let error;
try {
  await click('凌水');
  await click('开始使用');
  await see('第 17 周');
  await id('recommend').waitFor();
  const external = [];
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (/^https?:$/.test(u.protocol) && u.hostname !== '127.0.0.1') external.push(u.hostname);
  });
  for (const [q, key] of [
    ['计网域名解析', 'course:net'],
    ['ＯＳ进程', 'course:os'],
    ['线代消元法', 'course:linear'],
    ['操系', 'course:os'],
    ['i大工查分', 'source:idut'],
    ['美赛盘锦', 'source:mcm27'],
  ]) {
    await id('search-input').fill(q);
    await id('link-' + key).waitFor();
    const label = await id('link-' + key).getAttribute('aria-label');
    if (q === '线代消元法') {
      assert.ok(label.includes('消元'));
      await shot('01-cross-fields');
    }
    if (q === '操系') {
      assert.ok(label.includes('简称'));
      await shot('02-short-name');
    }
    note('A02 扩充，' + q + ' → ' + key + ' · ' + label.replaceAll('\n', ' / '));
  }
  await tap('link-source:mcm27');
  await click('加入计划');
  await tap('add-mcm27-register');
  await tap('add-mcm27-pay');
  assert.equal((await state()).tasks.length, 2);
  await click('返回');
  // Returning from the scoped search should preserve the exact query. That
  // single result now fits on the compact viewport. Use a real multi-hit list
  // to verify that clearing the query still resets a non-zero scroll position.
  assert.equal(await id('search-input').inputValue(), '美赛盘锦');
  await id('search-input').fill('美赛');
  await id('link-source:competitions').waitFor();
  await id('link-guide:contest').waitFor();
  const home = id('home-scroll');
  await page.waitForFunction(() => {
    const list = document.querySelector('[data-testid="home-scroll"]');
    return list && list.scrollHeight - list.clientHeight >= 100;
  });
  const offset = await home.evaluate((el) => {
    el.scrollTop = 100;
    return el.scrollTop;
  });
  assert.equal(offset, 100);
  await shot('02b-search-scrolled');
  await click('清空搜索');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="home-scroll"]').scrollTop === 0,
  );
  assert.equal(await id('search-input').inputValue(), '');
  note('清空搜索时回到页首，原偏移 ' + offset + ' px。');
  await tap('tab-Calendar');
  await click('单日');
  await click('后一天');
  await see('12 月 28 日');
  await tap('tab-Home');
  await id('search-input').fill('美赛');
  await tap('link-source:mcm27');
  await click('查看计划');
  await id('task-mcm27-register').waitFor();
  await tap('task-mcm27-register');
  await click('返回来源详情');
  await click('查看计划，2027 美赛 · 报名');
  const title = page.getByLabel('计划名称', { exact: true }).filter({ visible: true }).first();
  await title.fill('第一次改名 · 报名');
  await click('保存修改');
  await see('通知详情');
  await click('返回');
  await see('计划详情');
  assert.equal(await title.inputValue(), '第一次改名 · 报名');
  await click('保存修改');
  await see('第一次改名 · 报名');
  assert.equal(
    (await state()).tasks.find((t) => t.actionId === 'mcm27-register').title,
    '第一次改名 · 报名',
  );
  note('A03/A12 经来源重复进入同一条任务，退回第一层未覆盖新标题。跨页查看计划不受之前单日筛选影响。');
  await tap('tab-Home');
  assert.equal(await id('search-input').inputValue(), '美赛');
  await click('清空搜索');
  await tap('tab-Guides');
  await id('guide-software-use').scrollIntoViewIfNeeded();
  const scroll = () => id('guides-scroll').evaluate((el) => Math.round(el.scrollTop));
  const before = await scroll();
  assert.ok(before > 40);
  await shot('03-scrolled');
  await tap('guide-software-use');
  await see('成长指南');
  await click('返回');
  await see('正版软件');
  await page.waitForTimeout(240);
  assert.ok(
    Math.abs((await scroll()) - before) <= 2,
    '返回未保留滚动 ' + before + ' → ' + (await scroll()),
  );
  await shot('04-return-position');
  note('A13 返回前后滚动偏移 ' + before + ' → ' + (await scroll()) + ' px。');
  await tap('tab-Mine');
  await click('内容纠错');
  await page.getByLabel('条目编号或名称').fill('source:mcm27');
  await see('17247.htm');
  await see('2027 年美赛大工报名通知');
  await click('返回');
  await click('许可与致谢');
  const filter = page.getByLabel('按组件名称查找');
  await filter.fill('MITNC-1.0');
  await click(/大工同行/);
  await see('LicenseRef-MITNC-1.0');
  const project = await readFile('LICENSE', 'utf8');
  const normalize = (s) => s.trim().replace(/\s+/g, ' ');
  assert.ok(normalize(await page.locator('body').innerText()).includes(normalize(project)));
  await shot('05-project-license');
  await click('返回组件列表');
  note('可按 MITNC-1.0 查到大工同行原创代码许可，原文与仓库一致。');
  await filter.fill('learnX');
  await see('没有匹配的组件。');
  await filter.fill('lucide');
  await click(/lucide-react-native/i);
  await see('Cole Bemis');
  const notices = JSON.parse(await readFile('apps/mobile/src/licenses.json', 'utf8'));
  const license = notices
    .find((x) => x.name === 'lucide-react-native')
    .text.trim()
    .replace(/\s+/g, ' ');
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  assert.ok(body.includes(license));
  await shot('05-attribution');
  note('许可页能查阅 Lucide 与 Feather 的完整声明，已移除的改编模块不再列入组件。');
  // Represent an old installation, not a mutation to the shipped sample.
  await page.evaluate(() => {
    const key = 'dut-companion:personal',
      row = JSON.parse(localStorage.getItem(key));
    row.version = 1;
    for (const task of row.state.tasks) {
      delete task.originalSourceDate;
      delete task.originalTitle;
      if (task.actionId === 'mcm27-register') {
        task.sourceDate = '2026-12-30';
        task.date = '2026-12-29';
      } else {
        task.actionId = 'retired-pay';
        task.sourceId = 'retired';
        task.origin = 'source:retired';
        task.sourceTitle = '已撤下的旧版通知（测试）';
      }
    }
    localStorage.setItem(key, JSON.stringify(row));
  });
  await ctx.setOffline(true);
  await page.reload();
  await tap('tab-Calendar');
  await see('原文日期有变');
  await see('来源或事项已撤下');
  await shot('06-snapshots');
  await tap('task-mcm27-register');
  await see('原截止日期 2026-12-30');
  await see('未确认前');
  await shot('07-confirm-before');
  assert.equal(await page.getByLabel('个人日期（选填）').inputValue(), '2026-12-29');
  await click('确认采用 2026-12-31，取消旧提醒');
  await see('最近确认的日期 2026-12-31');
  const updated = (await state()).tasks.find((t) => t.actionId === 'mcm27-register');
  assert.equal(updated.originalSourceDate, '2026-12-30');
  assert.equal(updated.sourceDate, '2026-12-31');
  assert.equal(updated.date, '2026-12-31');
  await shot('08-confirm-after');
  await click('返回');
  await tap('task-retired-pay');
  await see('已撤下的旧版通知');
  assert.equal(await btn('返回来源详情').isEnabled(), false);
  await shot('09-removed');
  await page.reload();
  await see('第 17 周');
  assert.equal((await state()).tasks.length, 2);
  assert.equal(
    (await state()).tasks.find((t) => t.actionId === 'mcm27-register').sourceDate,
    '2026-12-31',
  );
  note(
    'A12 用户快照 v1 → v3。旧个人日期 12/29，原日期 12/30，确认后采用 12/31，保留旧值。下架来源保留标题和日期，链接禁用。',
  );
  const previous = await page.evaluate(() => {
    const k = 'dut-companion:personal';
    const value = localStorage.getItem(k);
    localStorage.setItem(k, JSON.stringify({ version: 999, state: { tasks: [] } }));
    return value;
  });
  await page.reload();
  await see('无法读取本机记录');
  await shot('10-recoverable');
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('dut-companion:personal')).version),
    999,
  );
  await page.evaluate((p) => localStorage.setItem('dut-companion:personal', p), previous);
  await click('重试');
  await see('第 17 周');
  assert.equal((await state()).tasks.length, 2);
  note('A12 未知用户数据版本未覆写。恢复测试副本后在错误页重试可回到首页。');
  await ctx.setOffline(false);
  await page.bringToFront();
  await page.waitForTimeout(360);
  assert.deepEqual(external, []);
  note('A11 本地浏览与离线恢复期间无 HTTP 外部主机。仅记录主机名，未打开外站。');
} catch (e) {
  error = e;
}
await finish(error);
