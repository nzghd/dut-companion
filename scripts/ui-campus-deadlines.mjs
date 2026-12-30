import assert from 'node:assert/strict';
import { openUI } from './ui-kit.mjs';

// Run after pnpm web:build. Both sessions use the real content and an isolated, offline store.
async function check(name, at, run) {
  const ui = await openUI('campus-deadlines/' + name, {
    at,
    zone: 'America/Los_Angeles',
    width: 360,
    height: 780,
  });
  const { page, ctx, click, id, tap, see, finish } = ui;
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const external = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(ui.url + '/'))
      external.push(new URL(r.url()).hostname);
  });
  let error;
  try {
    await click('凌水');
    await click('学院与入学年级');
    await click('数学科学学院');
    await field('入学年级（选填）').fill('2024');
    await click('开始使用');
    await id('home-notices').waitFor();
    await ctx.setOffline(true);
    const notice = async () => {
      await tap('home-notices');
      await id('search-input').fill('第二十六届大连理工大学大学生程序设计竞赛');
      await see('第二十六届大连理工大学大学生程序设计竞赛');
      await tap('notice-result-0');
      await see('通知详情');
    };
    await run({ ...ui, notice, field, back: () => click('返回') });
    assert.deepEqual(external, []);
  } catch (e) {
    error = e;
  } finally {
    await finish(error);
  }
}

await check(
  'notice-first',
  '2027-01-05T04:00:00Z',
  async ({ page, click, id, tap, see, state, note, shot, back, field, notice }) => {
    await notice();
    await tap('notice-plan');
    await see('新建计划');
    const date = field('个人日期（选填）');
    assert.equal(await date.inputValue(), '2027-01-07');
    await field('计划名称').fill('先复核我的校赛报名');
    await date.fill('2027-01-06');
    await tap('reminder-toggle');
    await id('reminder-date').fill('2027-01-06');
    await id('reminder-time').fill('17:30');
    await id('reminder-time').blur();
    await click('保存计划');
    await see('通知详情');
    const { tasks } = await state();
    assert.equal(tasks.length, 1);
    const item = tasks[0];
    assert.equal(item.date, '2027-01-06');
    assert.equal(item.sourceDate, '2027-01-08');
    assert.equal(item.remindAt, Date.parse('2027-01-06T09:30:00Z'));
    assert.equal(item.origin, 'notice:chuangxin.dlut.edu.cn/info/1020/17287.htm');
    assert.equal(item.sourceId, 'dut-competition-17287');
    assert.equal(item.actionId, 'review-registration');
    await page.reload();
    await id('home-notices').waitFor();
    assert(!(await id('recommend-programming').isVisible()));
    await click('找比赛');
    await click('校方赛事通知');
    await click('查看计划');
    await see('保存修改');
    assert.equal(await date.inputValue(), item.date);
    assert.equal(await field('计划名称').inputValue(), item.title);
    assert.equal(await id('reminder-time').inputValue(), '17:30');
    await click('返回来源详情');
    await see('通知详情');
    await see('报名截止 2027-01-08 12:00');
    await shot('notice-again');
    await back();
    await back();
    await back();
    await back();
    await id('search-input').fill('程序设计校赛');
    await click('可加入计划');
    const result = id('results-campus');
    await result.waitFor();
    const viewport = page.viewportSize();
    await page.setViewportSize({ width: 320, height: 740 });
    await result.getByText('第 26 届程序设计校赛', { exact: true }).waitFor();
    assert.match(await result.getAttribute('aria-label'), /第 26 届大工大学生程序设计竞赛/);
    assert.match(await result.innerText(), /2027-01-08 12:00/);
    await shot('compact-result');
    await page.setViewportSize(viewport);
    await result.getByText('第 26 届大工大学生程序设计竞赛', { exact: true }).waitFor();
    await tap('results-campus');
    await click('查看计划');
    await see('保存修改');
    await back();
    await back();
    await click('清空搜索');
    await tap('tab-Calendar');
    await tap('calendar-programming');
    await click('查看计划');
    await see('保存修改');
    await shot('calendar-same-plan');
    assert.deepEqual((await state()).tasks, tasks);
    note('通知先建，离线重开后从竞赛、原文、首页和日历回查，仅一条计划，个人日期和提醒不变。');
  },
);

await check(
  'at-cutoff',
  '2027-01-08T03:59:00Z',
  async ({ page, click, btn, id, tap, see, state, note, shot, field, notice }) => {
    await id('recommend-programming').waitFor();
    await click('展开一周日期');
    await page.getByLabel('1 月 8 日，有公开事项', { exact: true }).first().waitFor();
    await click('找比赛');
    await click('校方赛事通知');
    await click('安排复核');
    await see('新建计划');
    assert.equal(await field('个人日期（选填）').inputValue(), '2027-01-08');
    await page.clock.setFixedTime(new Date('2027-01-08T04:00:00Z'));
    await click('保存计划');
    await see('报名已截止，请返回核对');
    await shot('closing-on-save');
    assert.equal((await state()).tasks.length, 0);
    await page.reload();
    await id('home-notices').waitFor();
    assert(!(await id('recommend-programming').isVisible()));
    await id('search-input').fill('程序设计校赛');
    await click('可加入计划');
    await see('没有找到匹配内容');
    assert(!(await id('results-campus').isVisible()));
    await click('历史通知');
    await tap('results-campus');
    await see('报名已截止');
    assert(!(await btn('安排复核').isVisible()));
    await click('返回');
    await click('清空搜索');
    await tap('tab-Calendar');
    await see('近期公开事项');
    assert(!(await id('calendar-programming').isVisible()));
    await click('单日');
    await tap('calendar-programming');
    await see('报名已截止');
    await click('返回');
    await tap('tab-Home');
    await notice();
    await see('报名已截止');
    assert(!(await page.getByText('日期已过', { exact: true }).isVisible()));
    await tap('notice-plan');
    await see('校内选拔与报名');
    await see('报名已截止');
    assert(!(await btn('安排复核').isVisible()));
    assert.equal((await state()).tasks.length, 0);
    note('跨过北京时间正午，旧编辑页不新建。首页和日历保留历史信息，通知可回看校赛。');
  },
);

await check('all-results', '2027-01-05T04:00:00Z', async ({ id, tap, see, field, note }) => {
  await id('search-input').fill('程序设计校赛');
  await tap('results-campus');
  await see('校内选拔与报名');
  await field('搜索校方赛事与目录').fill('华为 ICT');
  await see('关于组织参加第十一届华为 ICT 大赛报名通知');
  note('从首页全部结果进入校方赛事后，可以改搜别的比赛。');
});
