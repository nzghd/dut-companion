import assert from 'node:assert/strict';
import { openUI } from './ui-kit.mjs';

async function run(name, at, play, options = {}) {
  const ui = await openUI('affairs/' + name, {
    width: 375,
    height: 812,
    zone: 'America/Los_Angeles',
    at,
    ...options,
  });
  const { page, ctx, finish, click, id, see, tap } = ui;
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const network = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(ui.url + '/'))
      network.push(new URL(r.url()).hostname);
  });
  async function notice(q) {
    await tap('home-notices');
    await id('search-input').fill(q);
    const target = id('notice-result-0');
    await target.filter({ hasText: q }).waitFor();
    await target.click();
    await id('notice-heading').waitFor();
  }
  const back = () => click('返回');
  const refresh = async () => {
    await page.reload();
    await id('home-notices').waitFor();
  };
  let failure;
  try {
    await click('凌水');
    await click('学院与入学年级');
    await click('软件学院');
    await field('入学年级（选填）').fill('2024');
    await click('开始使用');
    await id('home-notices').waitFor();
    await ctx.setOffline(true);
    await play({ ...ui, back, field, refresh, notice });
    assert.deepEqual(network, []);
  } catch (error) {
    failure = error;
  }
  await finish(failure);
}

await run(
  'steps',
  '2026-12-30T02:00:00Z',
  async ({ id, tap, see, click, back, state, note, refresh, shot, notice }) => {
    await id('faculty-updates').waitFor();
    const before = await id('faculty-updates').getAttribute('aria-label');
    const unread = Number(before.match(/(\d+) 条未读/)?.[1]);
    assert(unread > 0);
    await shot('home');
    await tap('faculty-updates');
    await see('本学院 · 近 14 天');
    await see('软件学院');
    assert.match(await id('notice-count').innerText(), new RegExp('未读.*' + unread + '$'));
    await tap('notice-result-0');
    await id('notice-heading').waitFor();
    await back();
    await back();
    await refresh();
    if (unread === 1) assert.equal(await id('faculty-updates').count(), 0);
    else
      assert.match(
        await id('faculty-updates').getAttribute('aria-label'),
        new RegExp(unread - 1 + ' 条未读'),
      );
    await tap('recommend');
    await tap('add-mcm27-register');
    await id('add-mcm27-register').waitFor({ state: 'hidden' });
    await back();
    await see('还可安排缴费');
    await shot('one-step-left');
    await notice('数学建模竞赛大连');
    await see('已安排 1 / 2 步');
    await tap('notice-plan');
    await tap('add-mcm27-pay');
    await id('add-mcm27-pay').waitFor({ state: 'hidden' });
    await refresh();
    assert.equal(await id('recommend').count(), 0);
    const saved = (await state()).tasks;
    assert.deepEqual(saved.map((t) => t.actionId).sort(), ['mcm27-pay', 'mcm27-register']);
    await tap('tab-Calendar');
    await tap('link-source:mcm27');
    await see('已加入 · 查看计划');
    await back();
    await tap('tab-Home');
    await tap('campus');
    await click('开发区');
    await click('保存偏好');
    await notice('数学建模竞赛大连');
    await see('开发区另行通知');
    await tap('notice-plan');
    await see('已加入 · 查看计划');
    assert.deepEqual((await state()).tasks, saved);
    note(
      '只匹配本学院 14 天内的来源，未读 ' +
        unread +
        ' → ' +
        (unread - 1) +
        '。美赛报名后仍可安排缴费，跨校区保留两项。',
    );
  },
);
await run(
  'exam',
  '2027-01-10T03:00:00Z',
  async ({ id, tap, see, click, back, state, note, refresh, shot, field }) => {
    await tap('recommend-dut-ncre-79-main');
    await see('报名截止 2027-01-13 16:00');
    await see('24 小时内');
    await tap('notice-plan');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-01-12');
    await field('个人日期（选填）').fill('2027-01-11');
    await field('计划名称').fill('考点和科目再核一遍');
    await tap('reminder-toggle');
    await id('reminder-date').fill('2027-01-13');
    await id('reminder-time').fill('16:00');
    await see('安排或提醒可能晚于截止时间');
    await id('reminder-date').fill('2027-01-11');
    await id('reminder-time').fill('08:30');
    await id('reminder-time').blur();
    await click('保存计划');
    await see('查看计划');
    const saved = (await state()).tasks;
    assert.equal(saved.length, 1);
    assert.equal(saved[0].date, '2027-01-11');
    assert.equal(saved[0].sourceDate, '2027-01-13');
    assert.equal(saved[0].remindAt, Date.parse('2027-01-11T00:30:00Z'));
    await refresh();
    assert.equal(await id('recommend-dut-ncre-79-main').count(), 0);
    await id('search-input').fill('NCRE');
    await click('可加入计划');
    await tap('results-dut-ncre-79-main');
    await tap('notice-plan');
    await see('保存修改');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-01-11');
    await back();
    await back();
    await click('清空搜索');
    await tap('tab-Calendar');
    await id('calendar-dut-ncre-79-main').scrollIntoViewIfNeeded();
    assert.match(await id('calendar-dut-ncre-79-main').getAttribute('aria-label'), /2027-01-13.*16:00/);
    await shot('personal-and-public');
    await tap('calendar-dut-ncre-79-main');
    await tap('notice-plan');
    await see('报名截止 2027-01-13 16:00');
    await shot('preserved');
    assert.deepEqual((await state()).tasks, saved);
    note('等级考试复核、官方时刻和个人提醒分开保存。首页、筛选、日历与通知指向一份计划。');
  },
  { width: 320, height: 740, scale: 1.3, dark: true },
);
await run(
  'boundary',
  '2027-01-13T07:59:00Z',
  async ({ id, notice, page, field, refresh, click, see, tap, shot, state, note }) => {
    await notice('全国计算机等级考试');
    await tap('notice-plan');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-01-13');
    await page.clock.setFixedTime(new Date('2027-01-13T08:00:00Z'));
    await click('保存计划');
    await see('报名已截止，请返回核对');
    assert.equal((await state()).tasks.length, 0);
    await refresh();
    assert.equal(await id('recommend-dut-ncre-79-main').count(), 0);
    await notice('全国计算机等级考试');
    assert.equal(await id('notice-plan').isEnabled(), false);
    await shot('closed');
    note('北京时间 16:00，旧表单不能绕过截止，刷新后不再推荐，原文仍可打开。');
  },
);
await run(
  'exchange',
  '2027-03-26T06:00:00Z',
  async ({ id, notice, field, refresh, click, see, tap, shot, state, note, back }) => {
    await notice('牛津大学伍斯特学院暑期');
    await tap('notice-plan');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-03-29');
    await field('计划名称').fill('先确认校内申请');
    await click('保存计划');
    await see('查看计划');
    const saved = (await state()).tasks;
    assert.equal(saved.length, 1);
    await refresh();
    await tap('campus');
    await click('盘锦');
    await click('保存偏好');
    await notice('牛津大学2027年暑期');
    await see('盘锦校区全日制');
    await see('查看计划');
    await shot('two-editions');
    await tap('notice-plan');
    await see('保存修改');
    assert.equal(await field('计划名称').inputValue(), '先确认校内申请');
    await back();
    await tap('affair-peer');
    await see('大工在读本科生');
    await tap('notice-plan');
    await see('保存修改');
    assert.deepEqual((await state()).tasks, saved);
    await refresh();
    assert.equal(await id('recommend-dut-worcester-2027-summer').count(), 0);
    note('项目和盘锦分别说明适用条件。切换校区并重开后，两个不同标题的原文共用同一复核计划。');
  },
);
await run(
  'policy',
  '2026-12-30T07:00:00Z',
  async ({ notice, tap, see, field, click, refresh, state, note }) => {
    await notice('2023级本科生推免');
    await see('历史政策');
    await tap('notice-plan');
    await see('2023 级入学');
    await click('个人复核');
    assert.equal(await field('个人日期（选填）').inputValue(), '');
    await click('保存计划');
    await refresh();
    await notice('2023级本科生推免');
    await tap('notice-plan');
    await click('个人复核');
    await see('保存修改');
    assert.equal((await state()).tasks.length, 1);
    note('2024 级查看 2023 级旧政策，仅可自行复核，无虚假申报截止日。重复打开复用原计划。');
  },
);

await run(
  'milestone',
  '2027-02-16T03:00:00Z',
  async ({ notice, tap, see, id, state, note, refresh, shot, field, click }) => {
    await id('search-input').fill('开学');
    await tap('plan-return');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-02-21');
    await see('报到注册日 2027-02-22');
    await field('个人日期（选填）').fill('2027-02-19');
    await click('保存计划');
    await refresh();
    await notice('关于2027年元旦及寒假安排的通知');
    await tap('notice-plan');
    await see('保存修改');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-02-19');
    await click('返回来源详情');
    await tap('locate-registration');
    await see('2 月 22 日报到注册');
    await tap('plan-return');
    await see('保存修改');
    await shot('return');
    const { tasks } = await state();
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].date, '2027-02-19');
    assert.equal(tasks[0].sourceDate, null);
    note('报到不是截止日，搜索、假期通知、日历 2 月 22 日共用一份个人复核。');
  },
);
await run(
  'personal-change',
  '2026-12-30T03:00:00Z',
  async ({ notice, tap, see, refresh, click, field, page, state, note, shot }) => {
    // Emulate a previous snapshot on the isolated test origin. Never mutate the user's real app store.
    await notice('全国计算机等级考试');
    await tap('notice-plan');
    await field('个人日期（选填）').fill('2027-01-09');
    await tap('reminder-toggle');
    await page.getByTestId('reminder-date').fill('2027-01-09');
    await page.getByTestId('reminder-time').fill('08:45');
    await page.getByTestId('reminder-time').blur();
    await click('保存计划');
    await see('查看计划');
    await page.evaluate(() => {
      const key = 'dut-companion:personal';
      const old = JSON.parse(localStorage.getItem(key)),
        task = old.state.tasks[0];
      task.sourceDate = task.originalSourceDate = '2027-01-10';
      localStorage.setItem(key, JSON.stringify(old));
    });
    const stored = (await state()).tasks;
    await refresh();
    await tap('affair-change');
    await see('原日期 2027-01-10，当前日期线索 2027-01-13');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-01-09');
    await shot('changed');
    await click('返回');
    await refresh();
    assert.deepEqual((await state()).tasks, stored);
    note('模拟旧来源日期与新记录不同。只提醒核对，重开后标题、个人日期和提醒保持原样。');
  },
);
