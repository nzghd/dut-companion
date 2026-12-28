import assert from 'node:assert/strict';
import { openUI } from './ui-kit.mjs';

const stage = process.env.STAGE || 'materials-v12/materials';
const review = JSON.parse((await import('node:fs')).readFileSync('docs/material-sources.json', 'utf8'));
const { page, ctx, shot, click, tap, see, state, note, finish } = await openUI(stage, {
  width: 360,
  height: 800,
});
let error;
try {
  await page.evaluate(() => {
    window.destinations = [];
    window.open = () => ({
      opener: null,
      location: { replace: (url) => window.destinations.push(url) },
    });
  });
  const opened = () => page.evaluate(() => window.destinations);
  const allText = () => page.evaluate(() => navigator.clipboard.readText());
  const fill = async (label, q) =>
    page.getByLabel(label, { exact: true }).filter({ visible: true }).first().fill(q);
  await click('跳过，直接进入');
  await fill('全局搜索', '计网 ＩＰ 地址计算');
  await tap('link-study:net-ip');
  await see('原仓库路径');
  await shot('01-file');
  await click('复制链接');
  const file = 'https://github.com/zhg1997/ssdut/blob/master/计算机网络/复习课/ip地址计算.pdf';
  assert.equal(decodeURI(await allText()), file);
  await tap('study-open');
  assert.deepEqual((await opened()).map(decodeURI), [file]);
  await tap('favorite');
  await see('已收藏');
  await click('反馈资料问题');
  await click('复制纠错模板');
  const body = await allText();
  assert(
    body.includes('study:net-ip') &&
      body.includes('https://github.com/zhg1997/ssdut/blob/master/') &&
      body.includes(review.checkedOn),
  );
  await click('返回');
  await click('加入计划');
  await see('计划名称');
  await click('保存计划');
  await see('原仓库路径');
  const saved = await state();
  assert(saved.tasks.some((t) => t.origin === 'study:net-ip'));
  assert(saved.recent.includes('study:net-ip') && saved.favorites.includes('study:net-ip'));
  note(
    'Global search → exact GitHub file, clipboard, correction, saved entry, history, new plan origin.',
  );
  await click(/查看所在课程目录/);
  await tap('study-open');
  assert((await opened()).map(decodeURI)[1].endsWith('ssdut/tree/master/计算机网络'));
  await click('返回');
  await click('返回');
  await click('清空搜索');
  await tap('tab-Library');
  await see('练习室');
  await shot('02-library');
  await click('资料库');
  await see('25 个主题');
  await shot('03-topics');
  await tap('subject-net');
  await see('10 条资料');
  await shot('04-network');
  await click('社区');
  await tap('link-study:net-ip');
  await ctx.setOffline(true);
  await tap('study-open');
  await see('当前离线');
  assert.equal((await opened()).length, 2);
  await tap('link-study:practice-ip');
  await see('主机地址为');
  await shot('05-offline');
  await fill('我的作答', '只留在本页 612');
  await click('查看例题解析');
  await see('共 62 个');
  await page
    .getByRole('button', { name: '继续做自测', exact: true })
    .first()
    .evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await click('继续做自测');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-testid="study-detail-scroll"]')].some(
      (n) => n.offsetWidth > 0 && n.scrollTop === 0,
    ),
  );
  await see('改用 /27');
  await click('核对自测答案');
  await see('可用 30 个');
  await tap('favorite');
  await see('已收藏');
  assert((await state()).favorites.includes('study:practice-ip'));
  await shot('06-self-check');
  assert(!JSON.stringify(await state()).includes('只留在本页'));
  await ctx.setOffline(false);
  await click('返回');
  await click('返回');
  await see('条资料');
  await click('返回');
  await click('返回');
  note(
    'Course folders and local alternative work with connectivity turned off. Example and self-check are independent.',
  );
  await click('校方资料');
  await tap('link-study:phy-hw1');
  await tap('study-open');
  assert.equal((await opened()).at(-1), review.pages.find((row) => row.id === 'phy-hw1').url);
  await click('返回');
  await click('返回');
  await click('公开课');
  await tap('link-study:mooc-linear');
  await tap('study-open');
  assert.equal((await opened()).at(-1), 'https://www.icourse163.org/course/DUT-1205979804');
  await click('返回');
  await click('返回');
  await tap('course-linear');
  await tap('course-dir-linear');
  assert.equal(
    decodeURI((await opened()).at(-1)),
    'https://github.com/libdlut/libdlut/tree/master/线性代数A',
  );
  await click('全部资料');
  await see('行列式');
  await click('返回');
  await click('返回');
  await fill('资料搜索', 'SQL');
  await see('SQL 分组');
  await shot('07-search');
  await click('查看全部');
  await click('资料库筛选');
  await click('软件学院');
  await click('查看 0 条资料');
  await see('没有匹配的资料');
  await fill('资料库搜索', '计网 IP');
  await see('ssdut');
  await click('清除条件');
  await click('按主题查看');
  await see('25 个主题');
  note(
    'Campus page, DUT MOOC, libdlut direct directory, SQL search and scoped filter use exact records.',
  );
  await page.reload();
  await see('常用入口');
  await tap('tab-Library');
  await click('练习室');
  await click('已收藏');
  await tap('link-study:practice-ip');
  await see('主机地址为');
  assert.equal(
    await page.getByLabel('我的作答', { exact: true }).filter({ visible: true }).first().inputValue(),
    '',
  );
  note('Favorite reopens after restart. No draft was stored.');
} catch (e) {
  error = e;
} finally {
  await finish(error);
}
for (const scale of [1, 1.3]) {
  const ui = await openUI(stage + '-dark-' + scale, {
    width: scale === 1 ? 390 : 320,
    height: 790,
    dark: true,
    scale,
  });
  let problem;
  try {
    await ui.click('跳过，直接进入');
    await ui.tap('tab-Library');
    await ui.see('资料库');
    await ui.shot('01-dark');
    await ui.click('资料库');
    await ui.see('个主题');
    await ui.shot('02-topics');
    await ui.tap('subject-db');
    await ui.tap('link-study:practice-sql');
    await ui.see('分组前后');
    await ui.shot('03-exercise');
    await ui.click('查看例题解析');
    await ui.see('GROUP BY course');
    const overflow = await ui.page.evaluate(
      () =>
        [...document.querySelectorAll('input,textarea,[role="button"]')].filter(
          (n) =>
            n.getBoundingClientRect().width > 0 && n.getBoundingClientRect().right > innerWidth + 2,
        ).length,
    );
    assert.equal(overflow, 0);
    ui.note('Dark mode layout ' + scale + 'x within viewport, SQL exercise works.');
  } catch (e) {
    problem = e;
  } finally {
    await ui.finish(problem);
  }
}
