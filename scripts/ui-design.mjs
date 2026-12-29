import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';

// Capture the actual running client. Use only UI interactions to populate data.
for (const [name, options] of [
  ['standard', { width: 390, height: 844 }],
  ['compact', { width: 360, height: 740 }],
  ['large', { width: 360, height: 800, scale: 1.3, dark: true }],
]) {
  const { page, shot, click, id, tap, see, state, note, finish } = await openUI(
    (process.env.STAGE || 'Design') + '/' + name,
    options,
  );
  let failure;
  async function snap(label) {
    await page
      .locator('[role="alert"]')
      .filter({ visible: true })
      .first()
      .waitFor({ state: 'hidden', timeout: 6000 });
    const overflow = await page.evaluate(() =>
      Array.from(document.querySelectorAll('input,textarea,[role=button],[role=checkbox]'))
        .filter((x) => {
          const box = x.getBoundingClientRect();
          return (
            box.width > 0 &&
            box.height > 0 &&
            x.closest('[aria-hidden=true]') === null &&
            (box.left < -1 || box.right > innerWidth + 1)
          );
        })
        .map((x) => x.getAttribute('aria-label')),
    );
    assert.deepEqual(overflow, [], label + ' horizontal overflow');
    const layout = await page.evaluate(() => {
      function visible(selector) {
        return [...document.querySelectorAll(selector)].filter(
          (el) => el.getBoundingClientRect().width > 0 && !el.closest('[aria-hidden=true]'),
        );
      }
      const labels = visible('[data-testid="upcoming-title"], [data-testid="catalog-description"]');
      const titles = visible('[data-testid="page-title"]');
      return {
        text: labels.map((el) => ({
          label: el.textContent,
          lines: Math.round(
            el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
          ),
        })),
        offsets: titles.map((el) => {
          const box = el.getBoundingClientRect();
          return Math.abs((box.left + box.right - innerWidth) / 2);
        }),
      };
    });
    if (['02-home', '06-planned'].includes(label)) {
      const header = await page.evaluate(() => {
        const byId = (name) => document.querySelector('[data-testid="' + name + '"]');
        const date = byId('today'),
          box = date.getBoundingClientRect();
        const art = byId('coast-art').getBoundingClientRect();
        const campus = byId('campus').getBoundingClientRect();
        return {
          lines: Math.round(box.height / parseFloat(getComputedStyle(date).lineHeight)),
          dateClear: box.right <= art.left + 1,
          campusClear: campus.bottom <= art.top + 1 || campus.right <= art.left + 1,
          height: art.height,
        };
      });
      assert.equal(header.lines, 1, label + ' date wrapping');
      assert(
        header.height > 30 && header.dateClear && header.campusClear,
        'Header graphic should be clear of text',
      );
      note(label + ' · 日期单行，插画与日期和校区按钮不重叠。');
    }
    if (['02-home', '08-library', '10-guides'].includes(label)) {
      assert.equal(layout.text.length, { '02-home': 1, '08-library': 4, '10-guides': 7 }[label]);
      const wrapped = layout.text.filter((t) => t.lines !== 1);
      assert.deepEqual(wrapped, [], label + ' sample labels should fit at the supported widths');
      note(label + ' · ' + layout.text.length + ' 行标题或副标题完整显示，无孤字换行。');
    }
    if (['05-notice', '09-linear'].includes(label)) {
      assert.equal(layout.offsets.length, 1, label);
      assert(layout.offsets[0] < 1, label + ' navigation title should remain centred');
      note(label + ' · 详情标题偏离屏幕中心 ' + layout.offsets[0] + ' px。');
    }
    await shot(label);
  }
  try {
    await see('开始使用');
    await snap('01-welcome');
    await click('凌水');
    await click('开始使用');
    await see('第 17 周');
    await snap('02-home');
    await click('展开一周日期');
    await click('12 月 31 日，有公开事项');
    await see('当天没有个人安排');
    await snap('03-week');
    await click('为当天添加计划');
    assert.equal(await page.getByLabel('个人日期（选填）').inputValue(), '2026-12-31');
    await click('返回');
    await click('收起一周日期');
    await id('search-input').fill('美赛');
    await see('条本地结果');
    await snap('04-search');
    await tap('link-source:mcm27');
    await see('办理请看原文');
    await snap('05-notice');
    await tap('favorite');
    await see('已收藏');
    const centerAfterSave = await id('page-title').evaluate((el) => {
      const box = el.getBoundingClientRect();
      return Math.abs((box.left + box.right - innerWidth) / 2);
    });
    assert(centerAfterSave < 1);
    note('收藏后，通知标题偏离屏幕中心 ' + centerAfterSave + ' px。');
    await tap('add-mcm27-register');
    await tap('add-mcm27-pay');
    assert.equal((await state()).tasks.length, 2);
    await click('返回');
    await click('清空搜索');
    for (const action of ['register', 'pay']) {
      const row = id('task-mcm27-' + action);
      await row.waitFor();
      assert((await row.getAttribute('aria-label')).includes('2026-12-31'));
      assert((await row.textContent()).includes('周四 截止'));
    }
    await snap('06-planned');
    await click('展开一周日期');
    await click('12 月 31 日，有个人待办，有公开事项');
    await click('查看这一天');
    await see('2026-12-31');
    await see('校历原文');
    await page
      .getByRole('button', { name: /2026-12-31 · 校历原文/ })
      .filter({ visible: true })
      .first()
      .waitFor();
    await snap('07-calendar');
    await tap('tab-Library');
    await see('课程包');
    await snap('08-library');
    await tap('course-linear');
    await see('团队原创');
    await snap('09-linear');
    await click('返回');
    await tap('tab-Guides');
    await see('成长指南');
    await snap('10-guides');
    await tap('guide-start');
    await page.getByRole('checkbox', { name: '标为完成，找对应报到须知' }).click();
    await click('返回');
    await see('1 / 3');
    await snap('11-progress');
    await tap('tab-Mine');
    await see('我的收藏');
    await snap('12-mine');
    note('周条展开、选日、带日期新建、收起、两项日期、跳转单日及 5 个主页可用，按钮横向均未越界。');
  } catch (e) {
    failure = e;
  }
  await finish(failure);
}
