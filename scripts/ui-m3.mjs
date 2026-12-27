import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { page, ctx, shot, click, btn, id, tap, see, state, note, finish, text, output } = await openUI(
  process.env.STAGE || 'M3',
  { width: 360, height: 800, zone: 'Europe/London', dark: true, scale: 1.3 },
);
let error;
const checkWidth = async (label) => {
  const out = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role=button],input,textarea,[role=checkbox]'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.top < innerHeight &&
          r.bottom > 0 &&
          e.closest('[aria-hidden=true]') === null &&
          (r.left < -1 || r.right > innerWidth + 1)
        );
      })
      .map((e) => [e.getAttribute('aria-label'), Math.floor(e.getBoundingClientRect().right)]),
  );
  assert.deepEqual(out, [], label);
};
try {
  await see('开始使用');
  await checkWidth('onboarding');
  await shot('01-welcome-130');
  await click('跳过，直接进入');
  await see('第 17 周');
  await checkWidth('home');
  await shot('02-home-130');
  await ctx.setOffline(true);
  await page.reload();
  await see('第 17 周');
  await id('search-input').fill('不存在的课程 9348');
  await see('没有找到匹配内容');
  await shot('03-empty');
  await click('清空搜索和筛选');
  await id('search-input').fill('线代');
  await tap('link-course:linear');
  await see('消元后');
  await checkWidth('course');
  await shot('04-course');
  await click('返回');
  await click('清空搜索');
  await tap('tab-Guides');
  await tap('guide-start');
  await see('找对应报到须知');
  await page.getByRole('checkbox', { name: '标为完成，找对应报到须知' }).click();
  await tap('step-source-welcome');
  await click('查看原文');
  await see('当前离线');
  await shot('05-offline');
  await click('返回');
  await click('返回');
  await tap('tab-Calendar');
  await click('新建计划');
  await click('保存计划');
  await see('请先写下要做的事');
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const title = '线代复习：整理增广矩阵的矛盾行与自由变量，再用一道题核对秩';
  await field('计划名称').fill(title);
  await field('个人日期（选填）').fill('20261232');
  await click('保存计划');
  await see('有效日期');
  await shot('06-invalid-date');
  await click('不设日期');
  await click('保存计划');
  await see('未定日期');
  await checkWidth('long task');
  await page.reload();
  await tap('tab-Calendar');
  await see('未定日期');
  await see(title);
  note(
    'A01 浏览器 360×800，1.3 倍正文、深色、伦敦时区，跳过偏好，测试专用缓存下离线重开、课程、指南、原文提示、无日期待办持久化。',
  );
  await click('学期与第 7 节示例');
  await see('未选时不推断');
  for (const [campus, time] of [
    ['凌水', '15:35'],
    ['开发区', '15:10'],
    ['盘锦', '15:20'],
  ]) {
    await click(campus);
    await see(time);
    await shot('period-' + time.replace(':', ''));
    note('A08 ' + campus + ' ' + time);
  }
  assert.equal((await state()).profile.campus, 'unknown');
  await click('第二学期');
  await see('2027-02-22');
  await see('第二学期 · 第 1 周');
  await click('月历');
  await click('回到今天');
  await see('2026-12-27');
  await shot('07-month-130');
  await checkWidth('month');
  await tap('day-2026-12-31');
  await see('当天公开事项');
  await see('2027 年美赛大工报名通知');
  await click('单日');
  for (const [day, label] of [
    ['2026-12-27', '第一学期 · 第 17 周'],
    ['2026-12-28', '第一学期 · 第 18 周'],
    ['2027-01-11', '寒假'],
    ['2027-02-22', '第二学期 · 第 1 周'],
    ['2027-06-21', '第三学期 · 第 1 周'],
    ['2028-01-01', '校历待更新'],
  ]) {
    await click('跳转日期');
    await field('选择日期').fill(day);
    await click('跳转');
    await see(day);
    await see(label);
    await shot('day-' + day);
    note('A07 ' + day + ' ' + label);
  }
  await click('全部');
  await click('新建计划');
  await field('计划名称').fill('提醒测试');
  await click('明天');
  await tap('reminder-toggle');
  await id('reminder-time').fill('0915');
  await see('自选时间');
  await shot('08-reminder');
  await click('保存计划');
  await see('当前环境不支持系统提醒');
  await id('calendar-scroll')
    .getByText('当前环境不支持系统提醒', { exact: false })
    .first()
    .scrollIntoViewIfNeeded();
  await shot('09-no-permission');
  let t = (await state()).tasks.find((t) => t.title === '提醒测试');
  assert.equal(t.reminderStatus, 'unavailable');
  assert.equal(t.remindAt, Date.UTC(2026, 11, 28, 1, 15));
  await id('calendar-scroll')
    .getByTestId('task-' + t.id)
    .click();
  await click('一周后');
  await see('改期将取消');
  await click('保存修改');
  t = (await state()).tasks.find((t) => t.title === '提醒测试');
  assert.equal(t.remindAt, null);
  assert.equal(t.date, '2027-01-03');
  await page.getByRole('checkbox', { name: '标为完成，提醒测试' }).click();
  await page.getByRole('checkbox', { name: '撤销完成，提醒测试' }).click();
  await id('calendar-scroll')
    .getByTestId('task-' + t.id)
    .click();
  await click('删除计划');
  await click('确认删除');
  await see('个人计划');
  assert.equal((await state()).tasks.length, 1);
  note('A10 浏览器无系统提醒能力，显示真实状态，计划保存；改期取消原提醒、完成、撤销和删除。');
  await tap('tab-Home');
  await click('全部服务');
  for (const code of [
    'idut',
    'portal',
    'webvpn',
    'teach',
    'calendar',
    'library',
    'welcome',
    'software',
    'graduate',
    'competitions',
  ])
    assert.equal(await id('service-' + code).count(), 1);
  await tap('service-portal');
  await see('仅根据校方目录收录');
  await click('用系统浏览器打开');
  await see('当前离线');
  await click('复制原始公开链接');
  await see('已复制');
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    'https://portal.dlut.edu.cn/',
  );
  await click('反馈此条目的问题');
  await field('问题描述').fill('请复核访问说明');
  await see('source:portal');
  await click('复制纠错模板');
  await see('已复制');
  const body = await page.evaluate(() => navigator.clipboard.readText());
  for (const part of ['source:portal', 'https://portal.dlut.edu.cn/', '2026-12-27', '请复核访问说明'])
    assert.ok(body.includes(part));
  await shot('10-correction');
  await click('返回');
  await tap('favorite');
  await click('返回');
  await click('返回');
  note('A11 离线提示、10 个服务入口、原始公开链接和纠错模板已检查。无登录和自动提交。');
  await tap('tab-Library');
  await tap('course-linear');
  await click('保存 PDF');
  await see('系统分享');
  await click('返回');
  await tap('tab-Mine');
  await click('浅色');
  await shot('11-light-130');
  await click('深色');
  await shot('12-dark-130');
  await click('隐私与数据清除');
  await click('清除最近浏览');
  await click('取消');
  assert.ok((await state()).recent.length > 0);
  await click('清除最近浏览');
  await click('确认清除');
  assert.equal((await state()).recent.length, 0);
  assert.ok((await state()).tasks.length > 0);
  await click('清除全部个人记录');
  await see('无法撤销');
  await shot('13-clear-confirm');
  await click('确认清除');
  await see('开始使用');
  await page.reload();
  await see('开始使用');
  await click('跳过，直接进入');
  const after = await state();
  for (const list of ['steps', 'files', 'favorites', 'recent', 'tasks'])
    assert.deepEqual(after[list], []);
  assert.deepEqual(after.cursors, {});
  assert.equal(after.theme, 'system');
  assert.equal(await page.evaluate(() => localStorage.getItem('dut-companion:pdf:linear')), null);
  await id('search-input').fill('计网');
  await see('计算机网络');
  await shot('14-local-content-retained');
  note(
    'A14 取消清除、分项清除和全部清除后重启；本机个人数据与 PDF 消失，保留离线内容，窄屏和深浅色控件宽度见截图。',
  );
} catch (e) {
  error = e;
}
await finish(error);
