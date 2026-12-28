import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const seed = JSON.parse(await readFile('packages/content/dut-campus.seed.json', 'utf8'));
const { page, ctx, shot, click, btn, id, tap, see, state, note, finish, text, output } = await openUI(
  process.env.STAGE || 'M2',
  { width: 390, height: 844 },
);
let error;
try {
  await click('跳过，直接进入');
  await see('第 17 周');
  await tap('tab-Home');
  for (const [q, expected] of Object.entries({
    线代: '线性代数',
    计网: '计算机网络',
    大物: '大学物理 A1',
    保研: '保研要分别查哪两类文件',
    论文软件: 'NoteExpress',
    MATLAB: '学校正版软件使用说明',
    美赛: '2027 年美赛大工报名通知',
    查分: 'i大工官方介绍',
  })) {
    await id('search-input').fill(q);
    await see(expected);
    const titles = await page
      .locator('[data-testid^="link-"]:visible')
      .evaluateAll((nodes) => nodes.map((x) => x.getAttribute('aria-label').split('，')[0]));
    assert.ok(
      titles.slice(0, 3).some((t) => t.includes(expected)),
      q + ' ' + titles.join(','),
    );
    note('A02 ' + q + ' → ' + titles.slice(0, 3).join(' | '));
    if (q === '论文软件') await shot('01-search-writing');
  }
  await tap('link-source:idut');
  await see('正式查询请自行打开');
  await shot('02-official-entry');
  assert.equal(await btn('保存 PDF').count(), 0);
  await click('返回');
  await click('清空搜索');
  await click('找比赛');
  await see('竞赛通知');
  await page.getByLabel('比赛搜索').fill('MCM 盘锦');
  await see('2027 年美赛大工报名通知');
  await click('待核对');
  await see('1 条通知');
  await shot('03-contest-search');
  await click('可加入计划');
  await see('暂无匹配通知');
  await click('清除筛选');
  await see('2027 年美赛大工报名通知');
  await click('全部通知');
  await see('1 条通知 · 15 份校方参考');
  await click('收起通知');
  await click('返回');
  await tap('campus');
  await click('学院与入学年级'); // Initially expanded when editing.
  if (!(await page.getByLabel('入学年级（选填）').isVisible())) await click('学院与入学年级');
  await click('未来技术 / 人工智能学院');
  await page.getByLabel('入学年级（选填）').fill('2024');
  await click('保存偏好');
  await id('search-input').fill('保研');
  await tap('link-source:recommend23');
  await see('年级不符');
  await see('历史示例');
  await see('本院推荐与目标院校接收');
  await shot('04-recommend');
  await tap('link-source:receive27');
  await see('2027 招生年度');
  await see('目标院校接收端');
  await shot('05-receive');
  note('A06 2024 级打开 2023 级推荐细则显示年级不符。跳转 2027 接收端可见招生年度与历史示例。');
  await click('返回');
  await click('返回');
  await click('清空搜索');
  await tap('tab-Library');
  await see('课程包');
  await shot('06-library');
  await click('筛选');
  await click('软件学院');
  await click('复习笔记');
  await click('查看筛选结果');
  assert.equal(await page.locator('[data-testid^="course-"]:visible').count(), 3);
  await tap('course-linear');
  await see('消元后');
  await click('查看答案要点');
  await click('核对自测答案');
  await see('令 y = t');
  await see('解唯一');
  await tap('favorite');
  await shot('07-linear');
  await click('复制目录名，线性代数A');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '线性代数A');
  await click('复制目录名，线性代数');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '线性代数');
  await click('保存 PDF');
  await see('系统分享');
  await click('预览 PDF');
  await see('已保存');
  await shot('08-card');
  await click('放大');
  await see('缩小');
  await click('缩小');
  const [download] = await Promise.all([page.waitForEvent('download'), click('导出 PDF')]);
  assert.equal(download.suggestedFilename(), '线性代数·原创复习卡.pdf');
  const saved = await readFile(await download.path());
  assert.deepEqual(saved, await readFile('apps/mobile/assets/cards/linear.pdf'));
  note('A09 保存、读取、导出的 PDF 与打包源文件逐字节相等，' + saved.length + ' bytes。');
  await click('返回');
  await click('加入计划');
  await see('计划名称');
  await click('保存计划');
  await click('返回');
  await see('复习笔记 · 软件学院');
  assert.equal(await page.locator('[data-testid^="course-"]:visible').count(), 3);
  await shot('09-filters');
  await click('清除筛选');
  for (const course of seed.courses) {
    await tap('course-' + course.id);
    await see('团队原创');
    await click('查看答案要点');
    await click('核对自测答案');
    await see('复习卡 · 第 1 版');
    await see('再练一次');
    await click('预览 PDF');
    await see('第 1 页');
    await shot('card-' + course.id);
    await click('返回');
    await click('返回');
  }
  await click('筛选');
  await click('正版软件');
  await click('查看筛选结果');
  await tap('link-source:software');
  await see('校园网环境');
  assert.equal(await btn('保存 PDF').count(), 0);
  assert.equal(await btn('系统分享').count(), 0);
  await click('返回');
  note('A09/A13 4 张复习卡、两套线代目录、复习任务、软件学院筛选和返回均验证。软件说明无文件动作。');
  await tap('tab-Guides');
  await see('新生入学');
  await shot('10-guides');
  for (const guide of seed.guides) {
    await tap('guide-' + guide.id);
    for (const [i, step] of guide.steps.entries()) {
      await click('第 ' + (i + 1) + ' 步，' + step.task);
      await see(step.hint);
      await tap('step-source-' + step.sourceIds[0]);
      await see('编辑摘要');
      await click('返回');
      await page.getByRole('checkbox', { name: '标为完成，' + step.task }).click();
      await page.getByRole('checkbox', { name: '撤销完成，' + step.task }).click();
      await page.getByRole('checkbox', { name: '标为完成，' + step.task }).click();
      await click('加入计划');
      await see('查看计划');
      if (guide.id === 'recommend' && i === 1) await shot('11-guide-step');
    }
    await see('这份指南已全部自查');
    await click('返回');
    await tap('guide-' + guide.id);
    await see('当前第 3 步');
    await click('返回');
    note('A13 ' + guide.id + ' 3/3 逐项勾选、撤销、重新勾选、出处及计划、上次位置。');
  }
  assert.equal((await state()).steps.length, 21);
  assert.equal((await state()).tasks.filter((t) => t.origin?.startsWith('guide:')).length, 21);
  await ctx.setOffline(true);
  await page.reload();
  await see('第 17 周');
  await tap('tab-Mine');
  await click('下载管理');
  await click('打开文件');
  await see('已保存');
  await shot('12-offline-saved');
  await click('系统分享');
  await see('当前浏览器不支持文件分享');
  await click('返回');
  await click('删除下载');
  await click('确认删除');
  await see('暂无已保存文件');
  assert.equal(await page.evaluate(() => localStorage.getItem('dut-companion:pdf:linear')), null);
  await click('返回');
  await click('我的收藏');
  await see('线性代数');
  await shot('13-kept-favorite');
  assert.ok((await state()).favorites.includes('course:linear'));
  assert.ok((await state()).tasks.some((t) => t.origin === 'course:linear'));
  await tap('link-course:linear');
  await tap('favorite');
  assert.ok((await state()).tasks.some((t) => t.origin === 'course:linear'));
  note(
    'A09 断网重载后本地打开，删除下载仍保留收藏，取消收藏仍保留计划。浏览器无文件分享能力，如实提示，原生面板单测另记。',
  );
} catch (e) {
  error = e;
}
await finish(error);
