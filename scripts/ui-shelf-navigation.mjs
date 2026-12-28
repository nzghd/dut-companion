import assert from 'node:assert/strict';
import { openUI } from './ui-kit.mjs';

const stage = process.env.STAGE || 'shelf-navigation';
for (const width of [390, 320]) {
  const { page, click, tap, see, shot, note, finish, id, btn } = await openUI(stage + '/' + width, {
    width,
    height: 740,
    scale: width === 320 ? 1.3 : 1,
  });
  const search = () => page.getByLabel('资料库搜索', { exact: true }).filter({ visible: true }).first();
  const list = () => click(width === 320 ? '全部条目' : '按条目查看');
  const topics = () => click('按主题查看');
  const check = async () => {
    assert.equal(await search().inputValue(), 'IP', '切换浏览方式不应清掉搜索词');
    await see('习题 · 软件学院');
    assert.equal(await btn('社区').getAttribute('aria-pressed'), 'true');
  };
  let error;
  try {
    await click('跳过，直接进入');
    const labels = ['Home', 'Library', 'Guides', 'Calendar', 'Mine'];
    for (const key of [...labels, 'Library', 'Library']) {
      await tap('tab-' + key);
      await page.locator('[data-testid="tab-' + key + '"][aria-pressed="true"]:visible').waitFor();
      const toolbar = page.locator('[data-testid^="tab-"]:visible');
      const layout = await toolbar.evaluateAll((items) =>
        items.map((el) => {
          const { left, right, width, height } = el.getBoundingClientRect();
          return {
            id: el.getAttribute('data-testid'),
            selected: el.getAttribute('aria-pressed') === 'true',
            left,
            right,
            width,
            height,
          };
        }),
      );
      assert.deepEqual(
        layout.map((t) => t.id),
        labels.map((name) => 'tab-' + name),
      );
      assert.deepEqual(
        layout.filter((t) => t.selected).map((t) => t.id),
        ['tab-' + key],
      );
      assert.ok(
        layout.every(
          (t, i) =>
            t.width >= 44 &&
            t.height >= 44 &&
            t.left >= 0 &&
            t.right <= width &&
            (i === 0 || t.left >= layout[i - 1].right - 0.5),
        ),
      );
    }
    const rootQuery = page.getByLabel('资料搜索', { exact: true }).filter({ visible: true }).first();
    await rootQuery.fill('IP');
    await tap('tab-Calendar');
    await tap('tab-Library');
    assert.equal(await rootQuery.inputValue(), 'IP');
    await rootQuery.fill('');
    note('五栏切换和重复点击、选中状态、触控范围、跨标签保留资料搜索均通过。');
    await click('资料库');
    await see('25 个主题');
    await list();
    await search().fill('IP');
    await click('社区');
    await click('资料库筛选');
    await click('习题');
    await click('软件学院');
    await click('查看 1 条资料');
    await id('link-study:net-ip').waitFor();
    await shot('01-entries');
    await topics();
    await shot('02-subjects');
    await check();
    await see('1 个主题 · 1 条');
    await id('subject-net').waitFor();
    assert.equal(await id('subject-linear').count(), 0);
    await tap('subject-net');
    await id('link-study:net-ip').waitFor();
    await check();
    await see('1 条资料');
    await tap('link-study:net-ip');
    await tap('favorite');
    await click('返回');
    await check();
    await click('返回');
    await see('1 个主题');
    await check();
    await list();
    await check();
    await id('link-study:net-ip').waitFor();
    await click('资料库筛选');
    await click('只看收藏');
    await click('查看 1 条资料');
    await topics();
    await see('习题 · 软件学院 · 已收藏');
    await search().fill('zz_no_hit');
    await see('没有符合条件的收藏');
    await list();
    assert.equal(await search().inputValue(), 'zz_no_hit');
    await topics();
    await search().fill('IP');
    await id('subject-net').waitFor();
    await click('清除条件');
    await see('25 个主题');
    assert.equal(await search().inputValue(), '');
    await list();
    await click(/继续加载/);
    const items = () => page.locator('[data-testid^="link-study:"]:visible').count();
    assert.equal(await items(), 24);
    await topics();
    await list();
    assert.equal(await items(), 24);
    note('条目与主题互切、进入分组与详情后逐级返回、零结果切换、主动重置和已加载条数通过。');
    await click('返回');
    await click('校方资料');
    await topics();
    await tap('subject-physics');
    assert.equal(await btn('校方').getAttribute('aria-pressed'), 'true');
    await click('返回');
    await click('返回');
    await click('练习室');
    await see('全部练习');
    assert.equal(await btn('按主题查看').count(), 0);
    note('校方快捷入口和练习室独立模式通过。');
  } catch (e) {
    error = e;
  }
  await finish(error);
}
