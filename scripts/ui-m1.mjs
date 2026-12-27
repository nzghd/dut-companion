import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';
const { page, ctx, shot, click, btn, id, tap, see, state, note, finish, text } = await openUI(
  process.env.STAGE || 'M1',
  { zone: 'America/Los_Angeles', video: process.env.RECORD === '1' },
);
let error;
try {
  await see('开始使用');
  await shot('01-welcome');
  await click('凌水');
  await click('开始使用');
  await see('第 17 周');
  await id('recommend').waitFor();
  await shot('02-home');
  const search = async (value) => {
    await id('search-input').fill(value);
    await see('本地结果');
  };
  await search('美赛');
  await see('2027 年美赛大工报名通知');
  await shot('03-search');
  await tap('link-source:mcm27');
  await see('2026-12-01');
  await see('创新创业学院');
  await see('开发区另行通知');
  await see('办理请看原文');
  await tap('favorite');
  await see('已收藏');
  await click('加入计划');
  await page.waitForTimeout(3900);
  await shot('04-notice');
  for (const a of ['register', 'pay']) {
    const b = id('add-mcm27-' + a);
    await b.evaluate((el) => {
      el.click();
      el.click();
    });
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('dut-companion:personal')).state.tasks.length > 0,
    );
  }
  const st = await state();
  assert.deepEqual(st.tasks.map((t) => t.actionId).sort(), ['mcm27-pay', 'mcm27-register']);
  assert.equal(st.favorites[0], 'source:mcm27');
  assert.ok(st.tasks.every((t) => t.date === '2026-12-31' && !t.done && !t.remindAt));
  note('A03 凌水 · 收藏，连续双击报名、缴费，完整状态共两项，截止仅日期。');
  await click('返回');
  assert.equal(await id('search-input').inputValue(), '美赛');
  await ctx.setOffline(true);
  await page.reload();
  await see('第 17 周');
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await tap('tab-Calendar');
  await see('2027 美赛 · 报名');
  await see('2027 美赛 · 缴费');
  await page.getByRole('checkbox', { name: '标为完成，2027 美赛 · 报名' }).click();
  assert.equal((await state()).tasks.filter((x) => x.done).length, 1);
  await shot('05-offline-done');
  await page.getByRole('checkbox', { name: '撤销完成，2027 美赛 · 报名' }).click();
  await page.reload();
  await see('第 17 周');
  assert.ok((await state()).tasks.every((t) => !t.done));
  await search('美赛 盘锦');
  await tap('link-source:mcm27');
  await click('查看原文');
  await see('当前离线');
  await shot('06-offline');
  note(
    'A01/A03 浏览器离线，测试专用缓存重载两次。两项可读，完成 1 项、撤销，重载均未完成，仍能查到，外链提示离线。',
  );
  await click('返回');
  await tap('campus');
  await click('开发区');
  await click('保存偏好');
  await see('开发区另行通知');
  await tap('link-source:mcm27');
  await see('开发区另行通知');
  await page.waitForTimeout(3650);
  await shot('07-scope');
  await click('返回');
  await tap('tab-Calendar');
  await see('范围变化');
  assert.equal((await state()).tasks.length, 2);
  await tap('task-mcm27-pay');
  await click('返回来源详情');
  await see('2027 年美赛大工报名通知');
  for (const name of ['开发区', '未选或其他', '盘锦', '凌水']) {
    await page.evaluate(() => localStorage.removeItem('dut-companion:personal'));
    await page.reload();
    await click(name);
    await click('开始使用');
    await search('美赛');
    await tap('link-source:mcm27');
    const allowed = ['凌水', '盘锦'].includes(name);
    assert.equal(await id('add-mcm27-pay').isEnabled(), allowed);
    assert.equal(await id('add-mcm27-register').isEnabled(), allowed);
    if (!allowed) {
      await see('个人复核');
      await click('个人复核');
      assert.equal(await page.getByLabel('个人日期（选填）').inputValue(), '');
    }
    note('A04 ' + name + ' 新增日期事项 = ' + allowed + '，检查两项操作。');
  }
  await id('add-mcm27-pay').click();
  await page.clock.setFixedTime(new Date('2026-12-31T15:59:00Z'));
  await page.reload();
  await search('美赛');
  await tap('link-source:mcm27');
  await see('今日截止，具体时间见原文');
  await shot('08-deadline');
  await page.clock.setFixedTime(new Date('2026-12-31T16:00:00Z'));
  await page.reload();
  await see('2027 年 1 月 1 日');
  assert.equal(await id('recommend').count(), 0);
  await search('美赛');
  await see('已过期');
  await tap('link-source:mcm27');
  await see('历史资料');
  await shot('09-archive');
  assert.equal((await state()).tasks.length, 1);
  await click('返回');
  await tap('tab-Calendar');
  await page.getByRole('checkbox', { name: '标为完成，2027 美赛 · 缴费' }).click();
  assert.equal((await state()).tasks[0].done, true);
  note(
    'A05 美国洛杉矶时区，UTC 15:59 → 16:00，北京从 12/31 今日截止切到 1/1 历史。首页不再推荐，原安排可完成。',
  );
} catch (e) {
  error = e;
}
await finish(error);
