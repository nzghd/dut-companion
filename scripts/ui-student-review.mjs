import assert from 'node:assert/strict';
import { openUI } from './ui-kit.mjs';

const width = Number(process.env.DUT_REVIEW_WIDTH ?? 360);
const { page, click, tap, see, btn, id, shot, state, note, finish } = await openUI(
  process.env.STAGE || 'student-review',
  {
    width,
    height: 800,
    zone: 'America/Los_Angeles',
    at: '2026-12-27T23:30:00Z',
    dark: width < 360,
    scale: width < 360 ? 1.25 : 1,
  },
);
const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const tick = (label) => page.getByRole('checkbox', { name: label, exact: true }).first().click();
const day = '2026-12-28';

async function add(name, at) {
  await click('新建计划');
  await field('计划名称').fill(name);
  if (at) await click('今天');
  else assert.equal(await field('个人日期（选填）').inputValue(), '');
  await tap('reminder-toggle');
  if (at) await id('reminder-time').fill(at);
  else await click('5 分钟后');
  await click('保存计划');
  await see('近期安排');
  const task = (await state()).tasks.find((t) => t.title === name);
  assert(task);
  return task.id;
}
async function checkTop(expected) {
  const list = id('home-scroll').locator('[data-testid^="task-"]');
  await id('task-' + expected[0]).waitFor();
  const top = await list.evaluateAll((els) => els.map((el) => el.getAttribute('data-testid').slice(5)));
  assert.deepEqual(top, expected);
}
let error;
try {
  await click('凌水');
  await click('学院与入学年级');
  await field('入学年级（选填）').fill('2024');
  await click('开始使用');
  await see('推荐指南');
  assert.equal(await page.getByText('初来大工', { exact: true }).count(), 0);
  const schedule = [];
  for (const [name, at] of [
    ['交线代作业', '0800'],
    ['实验课', '1000'],
    ['组会', '1400'],
    ['社团活动', '1700'],
    ['背单词', '2200'],
  ])
    schedule.push(await add(name, at));
  await checkTop(schedule.slice(0, 4));
  await shot('01-priorities');
  const reminder = await add('取外卖', null);
  await checkTop([reminder, ...schedule.slice(0, 3)]);
  await see('今天 07:35');
  await shot('02-reminder');
  await page.reload();
  await checkTop([reminder, ...schedule.slice(0, 3)]);
  assert.equal((await state()).tasks.find((t) => t.id === reminder).date, null);
  await click('展开一周日期');
  await click(/12 月 28 日，有个人待办/);
  await see('背单词');
  await tap('tab-Calendar');
  await click('单日');
  await id('calendar-scroll')
    .getByTestId('task-' + reminder)
    .waitFor();
  await see('6 项待办');
  await click('月历');
  assert.match(await id('day-' + day).getAttribute('aria-label'), /个人待办/);
  await tap('day-' + day);
  await id('calendar-scroll')
    .getByTestId('task-' + reminder)
    .scrollIntoViewIfNeeded();
  await shot('03-calendar');
  await tap('task-' + reminder);
  assert.equal(await field('个人日期（选填）').inputValue(), '');
  await see('日历会按提醒日期');
  await click('返回');
  note(
    '不同时区设备下，五项待办按北京时间排列，五分钟后提醒未改写个人日期。重开、周视图、单日和月历均可找到。',
  );
  await tap('tab-Home');
  await click('找比赛');
  const race = field('比赛搜索');
  await race.fill('程序设计校赛');
  await see('第 26 届大工大学生程序设计竞赛');
  await click('报名候选');
  await see('已匹配校方通知');
  await see('需核对全日制本科生身份');
  assert.equal(await page.getByText('未找到匹配的赛题').count(), 0);
  await shot('04-campus');
  await click('校方赛事通知');
  await see('报名截止 2027-01-08 12:00');
  await see('校区和年级相符');
  await click('返回');
  assert.equal(await race.inputValue(), '程序设计校赛');
  await click('7 天内截止');
  await see('未找到匹配的赛题');
  await click('清除筛选');
  await race.fill('ACM');
  await see('第 26 届大工大学生程序设计竞赛');
  await see('ACM SIGKDD');
  assert.equal(await page.getByText(/Cardiac MRI/).count(), 0);
  await shot('05-acm');
  await click('返回');
  await tap('tab-Mine');
  await click('校园偏好');
  await field('入学年级（选填）').fill('');
  await click('保存偏好');
  await tap('tab-Home');
  await click('找比赛');
  await race.fill('ACM');
  await click('报名候选');
  await see('校赛待核对');
  await see('还需确认校区或入学年级');
  assert.equal(await page.getByText(/已匹配校方通知|未找到匹配的赛题|暂无匹配通知/).count(), 0);
  await shot('09-check-profile');
  await click('待核对的校赛');
  await see('校区或年级待确认');
  assert.equal(await btn('安排复核').count(), 0);
  await click('返回');
  await click('补充校园偏好');
  await field('入学年级（选填）').fill('2024');
  await click('保存偏好');
  await see('已匹配校方通知');
  assert.equal(await race.inputValue(), 'ACM');
  assert.equal(await page.getByText('校赛待核对').count(), 0);
  await shot('10-profile-filled');
  await click('返回');
  note('未填年级可直接查看校赛，但不计作报名候选。补充偏好后自动重算，保留筛选及搜索词。');
  note('校赛报名筛选、学校原文详情、返回和七天边界通过。ACM 能找到校队和真实主办方。');
  await field('全局搜索').fill('IP计算');
  await see('学习资料 · 4');
  await field('全局搜索').fill('线代往年题');
  await see('暂未收录这门课的历年真题');
  await field('全局搜索').fill('');
  await tap('tab-Library');
  await field('资料搜索').fill('高数期末');
  await see('学习资料 · 6');
  await see('同课复习资料');
  await field('资料搜索').fill('');
  await click('资料库');
  const study = field('资料库搜索');
  await study.fill('IP计算');
  await see('4 条资料');
  await study.fill('线代往年题');
  await see('暂未收录这门课的历年真题');
  await click(width < 360 ? '全部条目' : '按条目查看');
  await see('线性代数 A 期末知识点');
  assert.equal(await study.inputValue(), '线代往年题');
  await shot('06-study');
  await click('返回');
  note('全局、资料、资料库三处搜索均可用，未收录真题时明确标出同课资料。');
  await tap('tab-Guides');
  await tap('guide-recommend');
  await click('加入计划');
  await see('查看计划');
  const plan = async () => (await state()).tasks.find((t) => t.actionId === 'step-recommend-1');
  await tick('标为完成，查本院推荐资格文件');
  await see('同时完成关联计划');
  assert(!(await plan()).done);
  await shot('07-confirm');
  await click('保留待办');
  assert(!(await plan()).done);
  await click('返回');
  await see('继续 · 查目标院系接收要求');
  await tap('tab-Home');
  await tap('resume-guide');
  await see('当前第 2 步');
  await id('step-recommend-2').getByText(/当前/).waitFor();
  await shot('08-resume');
  await click('第 1 步，查本院推荐资格文件');
  await click('同时完成计划');
  await see('关联计划已完成');
  assert((await plan()).done);
  await tick('撤销完成，查本院推荐资格文件');
  assert((await plan()).done);
  assert.equal((await state()).tasks.filter((t) => t.done).length, 1);
  note('保研指南从首页续到第二步，保留、确认完成和撤销自查各自独立。');
} catch (e) {
  error = e;
} finally {
  await finish(error);
}
