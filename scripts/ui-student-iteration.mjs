// Walk the shipped, disconnected single-file app with a deterministic Beijing date.
// One browser and one context at a time. No student records or remote accounts.
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { chromium, webkit, firefox } from 'playwright-core';

const artifact = 'artifacts/cross-platform/大工同行_离线体验.html';
const url = pathToFileURL(artifact).href;
const digest = createHash('sha256')
  .update(await readFile(artifact))
  .digest('hex');
const profiles = {
  chromium: [360, 800, false],
  webkit: [390, 844, false],
  firefox: [320, 720, true],
  wide: [1280, 900, false],
};
const requested = process.argv.slice(2);
for (const name of requested.length ? requested : Object.keys(profiles)) {
  const [width, height, dark] = profiles[name];
  const out = 'artifacts/student-iteration/proof/' + name;
  await mkdir(out, { recursive: true });
  const browser = await { chromium, webkit, firefox, wide: chromium }[name].launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width, height },
    locale: 'zh-CN',
    timezoneId: 'America/Los_Angeles',
    colorScheme: dark ? 'dark' : 'light',
  });
  const report = {
    digest,
    name,
    width,
    height,
    dark,
    engine: browser.version(),
    actions: [],
    errors: [],
    http: 0,
  };
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => report.errors.push(e.message));
  await page.route(/^https?:/, (r) => {
    report.http++;
    return r.abort();
  });
  await page.context().setOffline(true);
  const base = Date.parse('2026-12-29T12:00:00Z');
  await page.clock.setFixedTime(new Date(base));
  const visible = (locator) => locator.filter({ visible: true }).first();
  const id = (s) => visible(page.getByTestId(s));
  const tap = (s) => id(s).click();
  const click = (s) =>
    visible(page.getByRole('button', { name: s, exact: typeof s === 'string' })).click();
  const see = (s) => visible(page.getByText(s, { exact: false })).waitFor();
  const field = (s) => visible(page.getByLabel(s, { exact: true }));
  const search = async (label, q) => {
    const input = field(label);
    await input.click();
    await input.focus();
    await input.selectText();
    await page.keyboard.insertText(q);
    await page.waitForTimeout(100);
    assert.equal(await input.inputValue(), q);
  };
  const home = (q) => search('全局搜索', q);
  const board = (q) => search('搜索校园通知', q);
  const shot = async (label, locator) => {
    if (locator)
      await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(215);
    assert.equal(page.url(), url, 'stayed in the single-file app');
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll('[role=button],input,textarea,[data-testid="page-title"]')]
        .filter((el) => {
          if (el.closest('[aria-hidden=true]')) return false;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return false;
          for (let p = el.parentElement; p; p = p.parentElement)
            if (
              ['scroll', 'auto'].includes(getComputedStyle(p).overflowX) &&
              p.scrollWidth > p.clientWidth + 1
            )
              return false;
          return r.left < -1 || r.right > innerWidth + 1;
        })
        .map((el) => el.getAttribute('aria-label') || el.innerText),
    );
    await page.screenshot({ path: out + '/' + label + '.png' });
    assert.deepEqual(outside, [], label + ' 控件超宽');
    report.actions.push(label);
    console.log(name, label);
  };
  const back = async () => {
    await click('返回');
    await page.waitForTimeout(175);
  };
  try {
    await page.goto(url);
    await click('凌水');
    await click('学院与入学年级');
    await click('数学科学学院');
    await field('入学年级（选填）').fill('2024');
    await click('开始使用');
    // A locator can be "visible" below the fold. Check before any click or screenshot can scroll.
    const checkFirst = async (query, key) => {
      await home(query);
      const hit = id(key);
      await hit.waitFor();
      assert.equal(await page.getByTestId(key).count(), 1, query + ' 首条结果不重复');
      assert.ok(
        await hit.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2;
          return [r.top + 1, r.bottom - 1].every((y) => el.contains(document.elementFromPoint(x, y)));
        }),
        query + ' 首条结果应在首屏完整可点',
      );
    };
    for (const [query, key] of [
      ['复试', 'link-guide:exam'],
      ['新生', 'link-source:arrival26'],
    ]) {
      await checkFirst(query, key);
      await id('results-notices').waitFor();
      if (query === '复试') await id('help-admission').waitFor();
      await click('已收藏');
      await id(key).waitFor({ state: 'hidden' });
      await click('全部');
      await id(key).waitFor();
    }
    if (name === 'chromium') {
      // The software keyboard can occlude the layout without resizing the window.
      await home('复试');
      await page.evaluate(() => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, value: 400 });
        visualViewport.dispatchEvent(new Event('resize'));
      });
      try {
        await id('campus').waitFor({ state: 'hidden', timeout: 2000 });
        const match = await id('link-guide:exam').boundingBox();
        assert.ok(match && match.y + match.height <= 400);
        assert.ok(await field('全局搜索').evaluate((el) => el === document.activeElement));
      } finally {
        await page.evaluate(() => {
          delete visualViewport.height;
          visualViewport.dispatchEvent(new Event('resize'));
        });
      }
      await click('清空搜索');
      await page.setViewportSize({ width: 320, height: 568 });
      await checkFirst('美赛', 'link-source:mcm27');
      assert.ok(await field('全局搜索').evaluate((el) => el === document.activeElement));
      await checkFirst('新生', 'link-source:arrival26');
      const countLine = await visible(page.getByText(/\d+ 条本地结果/)).boundingBox();
      const savedFilter = await visible(
        page.getByRole('button', { name: '已收藏', exact: true }),
      ).boundingBox();
      assert.ok(countLine && savedFilter && countLine.y < savedFilter.y + savedFilter.height);
      await click('清空搜索');
      await id('campus').waitFor();
      await page.setViewportSize({ width, height });
    }
    await home('推免');
    await id('recommendation-scope').waitFor();
    assert.equal(await page.getByTestId('link-source:recommend23').count(), 0);
    const scope = await id('recommendation-scope').boundingBox();
    const admission = await id('link-source:receive27').boundingBox();
    assert.ok(scope && admission && scope.y < admission.y, '接收预报名不应抢在本院推荐提示前面');
    await home('招聘');
    await tap('results-notices');
    await id('notice-result-0').waitFor();
    assert.deepEqual(Object.keys(await page.evaluate(() => history.state)).sort(), ['depth', 'dut']);
    await page.goBack();
    await id('home-scroll').waitFor();
    assert.equal(await field('全局搜索').inputValue(), '招聘');
    await shot('01-browser-back');
    await page.goForward();
    await id('notice-result-0').waitFor();
    await board('讲座');
    await see('未来 7 天 · 已核对开讲时间');
    await shot('02-lecture', id('help-lecture'));
    await click(/^计划听报告，C/);
    assert.equal(await field('个人日期（选填）').inputValue(), '2026-12-30');
    assert.match(await field('计划名称').inputValue(), /^13:30 .*524/);
    await shot('02b-lecture-plan');
    await back();
    await click(/^仅标题 /);
    assert.match(await id('notice-result-0').innerText(), /讲座/);
    await shot('03-title-only', id('notice-result-0'));
    await click('快截止');
    await click('按开讲时间找讲座');
    await id('help-lecture').waitFor();
    assert.equal(await field('搜索校园通知').inputValue(), '讲座');
    await board('交通');
    await see('凌水校区交通');
    assert.doesNotMatch(await page.locator('body').innerText(), /开题报告提交通知/);
    await board('盘锦送站');
    await click('营口东站');
    await see('周五 16:15');
    await shot('04-rail', id('help-travel'));
    await board('学校到盘锦站');
    await see('盘锦校区 → 盘锦站');
    await see('辽东湾 2 路转 T1');
    await shot('04a-depart', id('help-travel'));
    await click('回学校');
    await see('盘锦站 → 盘锦校区');
    await see('辽河大桥');
    await click('盘锦北站');
    await see('81 路');
    await board('停电');
    await see('水电与临时服务通知');
    await click('开发区');
    await id('campus-page-outage').waitFor();
    await shot('04b-outage', id('help-power'));
    await board('复试');
    await tap('notices-filter');
    await search('发布单位', '人文');
    await click('人文学院');
    await see('近期索引没有匹配的通知');
    await shot('04c-filter-empty', visible(page.getByRole('button', { name: '查看校方入口' })));
    await click('查看校方入口');
    await id('campus-page-fhssAdmissions').waitFor();
    await shot('04d-fhss', id('help-admission'));
    await click('清除来源筛选');
    await board('人文学院复试');
    await id('campus-page-fhss').waitFor();
    await board('调档');
    await id('campus-page-records').waitFor();
    await shot('04e-records', id('help-admission'));
    await board('汉语');
    await id('campus-page-chinese').waitFor();
    await board('留学生');
    await shot('05-international', id('help-exchange'));
    await board('元旦');
    await id('locate-newYear').waitFor();
    assert.match(await id('notice-result-0').innerText(), /关于2027年元旦及寒假安排的通知/);
    assert.doesNotMatch(await id('notice-result-0').innerText(), /【转】|盘锦/);
    await shot('06-new-year', id('leave-answer'));
    await visible(
      page.getByRole('button', { name: /盘锦校区关于2027年元旦及寒假放假安排的通知/ }),
    ).click();
    await id('notice-heading').waitFor();
    await see('本科生寒假 · 1 月 10 日 至 2 月 21 日');
    await see('由导师');
    await tap('notice-star');
    await shot('07-notice', id('leave-answer'));
    await page.goBack();
    await id('notice-count').waitFor();
    assert.equal(await field('搜索校园通知').inputValue(), '元旦');
    await visible(
      page.getByRole('button', { name: /盘锦校区关于2027年元旦及寒假放假安排的通知/ }),
    ).click();
    await tap('locate-undergrad');
    await id('calendar-scroll').waitFor();
    await see('2027-01-10');
    await shot('08-calendar');
    await tap('tab-Home');
    await home('寒假');
    await see('1 月 10 日 至 2 月 21 日');
    await tap('locate-undergrad');
    await see('2027-01-10');
    await tap('tab-Home');
    await home('元旦');
    await tap('locate-newYear');
    await see('2027-01-01');
    await tap('tab-Home');
    await home('开发区自习');
    await see('带插座的独立卡位');
    await shot('09-study', id('help-study'));
    await home('设计院');
    await id('campus-page-powerDesign').waitFor();
    await shot('09b-design', id('campus-page-design'));
    await home('暑期实习');
    await id('campus-page-internships').waitFor();
    await shot('10-jobs', id('help-work'));
    await click('记录投递计划');
    assert.match(await field('计划名称').inputValue(), /实习/);
    assert.equal(await field('个人日期（选填）').inputValue(), '');
    await back();
    await click('改查「实习」通知');
    assert.equal(await field('搜索校园通知').inputValue(), '实习');
    await back();
    await home('数院推免');
    await see('数院推免 · 竞赛计分摘要');
    await click('展开计分摘要');
    await see('附件 2 全国');
    await shot('11-math', id('recommendation-scope'));
    await click('查看保研指南');
    await id('step-source-math-ug').waitFor();
    await shot('12-guide', id('step-recommend-1'));
    assert.equal(await id('step-source-faculty').count(), 0);
    await click('查看原文');
    await see('数学科学学院本科通知');
    await back();
    await click('加入计划');
    await click('查看计划');
    await see('数学科学学院本科通知');
    await back();
    await back();
    await tap('tab-Guides');
    await tap('guide-papers');
    await click('第 2 步，建立第一条引用');
    await id('word-citation').waitFor();
    await click('手打编号');
    await see('文末还没有对应题录');
    await click('模拟插入引文');
    await see('校园观察记录方法');
    await shot('13-citation', id('word-citation'));
    await back();
    await tap('tab-Home');
    await click('清空搜索');
    await click('找比赛');
    await click('竞赛筛选');
    await click('报名候选');
    await click('新手友好');
    await shot('14-filters');
    await click('应用当前条件');
    await see('赛事库 · 5');
    await shot('14b-results', visible(page.getByText('赛事库 · 5', { exact: true })));
    await click('竞赛筛选');
    await see('已选 2 项');
    await click('有奖金');
    await back();
    await see('赛事库 · 5');
    await click('竞赛筛选');
    await click('新手友好');
    await see('已选 1 项');
    await page.goBack();
    await see('赛事库 · 5');
    await shot('14c-cancel', visible(page.getByText('赛事库 · 5', { exact: true })));
    await click('竞赛筛选');
    await see('已选 2 项');
    await click('应用筛选');
    await see('赛事库 · 5');
    await tap('race-devpost-32197');
    await see('居住地限制');
    await shot('15-eligibility');
    await back();
    await back();
    await tap('tab-Library');
    await click('资料库');
    await field('资料库搜索').fill('根式相减');
    await click(/^(?:按条目查看|全部条目)$/);
    await tap('link-study:practice-limit');
    await field('我的作答').fill('分子分母同乘根号(4+x)+2，约掉x，得1/4');
    await click('检查这一步');
    await see('最后的数值都吻合');
    await shot('16-feedback', id('local-feedback'));
    await back();
    await field('资料库搜索').fill('高数真题');
    await see('暂未收录这门课的历年真题');
    await shot('17-mock-entry', id('calculus-mock'));
    await tap('calculus-mock');
    await tap('mock-start');
    await see('20:00');
    await tap('mock-choice-A');
    await tap('mock-choice-B');
    await tap('mock-index-2');
    await tap('mock-choice-A');
    await shot('18-mock');
    assert.equal(await id('mock-answer').count(), 0);
    await back();
    await page.clock.setFixedTime(new Date(base + 60000));
    await search('资料库搜索', '软院数据结构往年卷');
    await see('暂未收录这门课的历年真题');
    await id('structures-mock').waitFor();
    await shot('18b-structures', id('structures-mock'));
    await tap('structures-mock');
    await tap('mock-start');
    await see('空栈依次执行');
    await tap('mock-choice-D');
    await see('已答 1 题');
    await back();
    await search('资料库搜索', '高数真题');
    await tap('calculus-mock');
    await see('19:00');
    await see('已答 2 题');
    await tap('mock-submit');
    await click('继续答题');
    await tap('mock-submit');
    await tap('mock-confirm');
    await see('10 分 · 答对 1 / 10');
    await shot('19-score');
    await click('错题换练 · 9');
    await see('18:00');
    await see('cos(2x)');
    await tap('mock-choice-C');
    await page.clock.setFixedTime(new Date(base + 20 * 60000));
    await see('时间到 · 已交卷');
    await see('11 分 · 答对 1 / 9');
    await shot('20-timeout');
    await click('清除本次作答');
    await id('mock-start').waitFor();
    await back();
    await back();
    await tap('tab-Home');
    await home('数据结构');
    await shot('21-ds-home', id('structures-mock'));
    await tap('structures-mock');
    await see('01:00');
    await see('已答 1 题');
    await tap('mock-submit');
    await tap('mock-confirm');
    await see('10 分 · 答对 1 / 10');
    await click('错题换练 · 9');
    await see('循环队列数组长度为 9');
    await shot('22-ds-retry');
    await back();
    await home('高数模拟卷');
    await tap('calculus-mock');
    await id('mock-start').waitFor();
    await back();
    await click('清空搜索');
    await click('新建计划');
    const plan = '模拟报名 · 核对截止日';
    await field('计划名称').fill(plan);
    await field('个人日期（选填）').fill('2026-12-31');
    await click('保存计划');
    await visible(page.getByText(plan, { exact: true })).click();
    await id('export-previous-evening').waitFor();
    await shot('23-export', id('export-previous-evening'));
    const pending = page.waitForEvent('download');
    await tap('export-previous-evening');
    const file = await pending;
    const ics = await readFile(await file.path(), 'utf8');
    assert.ok(ics.includes('DTSTART;VALUE=DATE:20261231\r\n'));
    assert.ok(ics.includes('TRIGGER;VALUE=DATE-TIME:20261230T110000Z\r\n'));
    assert.ok(ics.includes('SUMMARY:' + plan + '\r\n'));
    await writeFile(out + '/sample.ics', ics);
    await file.delete();
    assert.equal(report.http, 0);
    assert.deepEqual(report.errors, []);
    report.ok = true;
  } catch (e) {
    report.ok = false;
    console.log(
      'FAILED',
      name,
      report.actions.at(-1),
      report.errors,
      await page
        .locator('body')
        .innerText({ timeout: 1500 })
        .then((s) => s.slice(0, 500))
        .catch(() => '<unavailable>'),
    );
    await page.screenshot({ path: out + '/failure.png' }).catch(() => {});
    throw e;
  } finally {
    await writeFile(out + '/results.json', JSON.stringify(report, null, 2));
    await browser.close();
  }
}
