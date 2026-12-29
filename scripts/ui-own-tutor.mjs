// The reserved endpoint is intercepted before any call can leave the browser.
// No server, provider account or API key is used for this simulation.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openUI } from './ui-kit.mjs';
import { createRequire } from 'node:module';
const { prepare } = createRequire(import.meta.url)('../apps/mobile/src/materials/tutor/protocol.ts');

const root = 'artifacts/ai-tutor/';
mkdirSync(root + 'screens', { recursive: true });
const endpoint = 'https://tutor.example.test/v1/chat/completions';
const model = 'classroom-simulation';
const marker = 'own-simulated-local-only';
const target = { provider: 'custom', label: '自定义兼容接口', endpoint, model };
const question = '只在夜跑群发放问卷，八成受访者赞成延长操场开放时间。能说全校八成学生都赞成吗？';
const reference = '先分清受访者和目标群体。\n再看抽样方式是否覆盖目标群体。';
const previous = '问过一些同学就能下结论。';
const prediction = '先看这一页的参考解析。';
const privateReason = '我最开始忽略了调查途径。';
const changedReason = '我重新检查了调查可能漏掉的人。';
const incorrect = '八成受访者赞成，所以全校八成学生赞成。';
const revision = '不能。问卷只在夜跑群发放，没入群的人没有机会回答，他们的意见可能不同。';
const transfer =
  '图书馆工作日下午在馆内访问了读者，九成希望增设夜间座位。能说全校九成学生都希望增设吗？请说明理由。';
const independent = '不能。只有这个时段来馆的读者可能被访，其他学生的需求还不清楚。';
const manual = '把问卷发给全校同学，只有极少数人自愿回答，能用这些回答代表大家吗？';
const selfAnswer = '收到问卷的人不一定都会作答，愿意回答的人可能意见更强烈。';
const first = '你读对了受访者中的比例。把“受访者”换成“全校学生”时，哪些人可能根本没有机会填问卷？';
const improved =
  '你已经指出了未入群的人没有机会回答。如果问卷发给全校，但只有少数人回复，还有什么要核对？';
const checked = '你找到了时间和地点的限制。要让不常到馆的人也有机会表达意见，可以怎样联系他们？';
const hints = [
  '题干里，有机会收到问卷的人和实际回答的人是同一群人吗？',
  '把收到问卷和交回问卷的人分两列。哪一列决定了统计结果？',
  '假设有十个人收到问卷，其中两个人交回。统计结果直接描述的是哪几个人？',
];
const localValues = [
  previous,
  prediction,
  privateReason,
  changedReason,
  ...reference.split('\n'),
  marker,
];
const examples = {
  question,
  incorrect,
  first,
  revision,
  improved,
  transfer,
  independent,
  checked,
  manual,
  selfAnswer,
  hints,
};
const results = [];
async function run(narrow) {
  const size = narrow
    ? { width: 320, height: 778, dark: true, scale: 1.3 }
    : { width: 390, height: 844 };
  const ui = await openUI('ai-tutor-own' + (narrow ? '-compact' : '-mobile'), {
    ...size,
    serviceWorker: false,
  });
  const { page, ctx, click, btn, tap, see, note, id } = ui;
  page.setDefaultTimeout(9500);
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const answer = field('我的作答');
  const sheet = id('send-sheet');
  const sent = [],
    events = [],
    unexpected = [];
  const shots = [];
  let failure,
    reply = '',
    delay = false;
  const center = async (loc) => {
    await loc.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(350);
  };
  const shot = async (name, loc) => {
    if (loc) await center(loc);
    if (await sheet.count()) {
      const box = await btn('确认发送一次').boundingBox();
      assert(
        box && box.y >= 0 && box.y + box.height <= page.viewportSize().height + 1,
        'Entire confirm button must be on screen',
      );
    }
    assert.equal(await field('API 密钥').count(), 0);
    const issues = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[role="button"],textarea,[data-testid="own-feedback"],[data-testid="scratch-question"],[data-testid="send-sheet"]',
        ),
      ]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return (
            b.width > 0 &&
            el.checkVisibility() &&
            !el.closest('[aria-hidden=true]') &&
            (b.left < -1 || b.right > innerWidth + 1)
          );
        })
        .map((el) => el.getAttribute('aria-label') || el.getAttribute('data-testid')),
    );
    assert.deepEqual(issues, [], name);
    const path = 'screens/own-ai-' + name + '.png';
    await page.screenshot({ path: root + path });
    shots.push(path);
  };
  async function noStorage() {
    const state = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage, location.href, history.state]),
    );
    for (const value of [
      ...localValues,
      question,
      first,
      incorrect,
      revision,
      transfer,
      independent,
      manual,
      checked,
      selfAnswer,
    ]) {
      assert(!state.includes(value), 'A practice value was persisted');
    }
  }
  const expectText = async (loc, value) => {
    await loc.waitFor({ state: 'visible' });
    assert.equal(await loc.innerText(), value);
  };
  async function setup() {
    await see('用自己的 API 练习');
    await click('自定义兼容接口');
    await field('HTTPS 接口地址').fill('https://tutor.example.test/v1');
    await field('模型名称').fill(model);
    await field('API 密钥').fill(marker);
    await click('仅本次会话开启');
    await btn('检查思路').waitFor();
  }
  // Compare the visible sheet, the real HTTP body and the intended local fields
  // independently. Only store a sanitized transcript, never headers or raw errors.
  async function send({
    topic = '原题',
    q = question,
    a = '',
    label = '检查思路',
    response,
    need,
    photo,
    stop = false,
    replaces = false,
    direction,
    chooseDirection = false,
  }) {
    const before = sent.length;
    const hint = !['检查思路', '换题练习'].includes(label);
    const action = hint ? '提示一步' : label;
    const expected = prepare(target, {
      source: 'own',
      topic,
      question: q,
      answer: a,
      action,
      need,
      ...(hint ? { hintStep: label } : {}),
    });
    assert.equal(typeof expected, 'object');
    reply = direction ? response + '\n练习方向：' + direction : response;
    delay = stop;
    await click(chooseDirection ? '针对「' + need + '」换题' : label);
    await sheet.waitFor();
    const text = await sheet.innerText();
    for (const value of [
      model,
      endpoint,
      '自带题',
      topic,
      label,
      q,
      a || '未填写，不发送作答',
      expected.instruction,
      '可能产生费用',
    ])
      assert(text.includes(value), 'Preview field missing: ' + value);
    assert.equal(text.includes('替换上一道 AI 新题'), replaces);
    for (const val of localValues) assert(!text.includes(val));
    if (photo) await shot(photo, btn('确认发送一次'));
    assert.equal(sent.length, before);
    await click('确认发送一次');
    if (stop) {
      await btn('停止等待').waitFor();
      await click('停止等待');
      await see('已停止等待');
    } else {
      await sheet.waitFor({ state: 'hidden' });
      await see(response);
    }
    assert.equal(sent.length, before + 1);
    const body = sent.at(-1);
    assert.deepEqual(body, {
      model,
      stream: false,
      max_tokens: 900,
      messages: [
        { role: 'system', content: expected.instruction },
        { role: 'user', content: JSON.stringify({ 题目: q, ...(a ? { 作答: a } : {}) }) },
      ],
    });
    for (const val of localValues) assert(!JSON.stringify(body).includes(val));
    events.push({
      topic,
      label,
      question: q,
      answer: a,
      need,
      direction,
      chooseDirection,
      system: expected.instruction,
      previewMatched: true,
      requests: 1,
      received: stop ? null : response,
      stopped: stop,
    });
  }
  try {
    await ctx.route(/^https?:/, async (route) => {
      const request = route.request();
      if (request.url().startsWith(ui.url + '/')) return route.continue();
      if (request.url() !== endpoint) {
        unexpected.push(new URL(request.url()).hostname);
        return route.abort();
      }
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization,cache-control,content-type',
        'Access-Control-Allow-Methods': 'POST,OPTIONS',
      };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
      assert.equal(request.method(), 'POST');
      const content = reply;
      assert(content, 'Unexpected request');
      sent.push(request.postDataJSON());
      if (delay) await new Promise((resolve) => setTimeout(resolve, 700));
      return route.fulfill({
        headers,
        json: { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] },
      });
    });
    await click('跳过，直接进入');
    await tap('tab-Library');
    await click('练习室');
    await see('AI 辅导已关闭');
    await click('用自己的题练');
    await field('题目').fill(question);
    await click('添加参考解析（选填）');
    await field('参考解析').fill(reference);
    await click('开始练习');
    await answer.fill(previous);
    await click('分步对照');
    await field('我的预测').fill(prediction);
    await click('看这一步');
    await click('从这步改');
    await answer.fill('需要核对采访范围。');
    await field('为什么这样改').fill(privateReason);
    assert.equal(await btn('检查思路').count(), 0);
    if (!narrow) await shot('entry', btn('请 AI 辅导'));
    await click('请 AI 辅导');
    await see('用自己的 API 练习');
    await page.keyboard.press('Escape');
    await btn('请 AI 辅导').waitFor();
    assert.equal(await field('为什么这样改').inputValue(), privateReason);
    await click('请 AI 辅导');
    await setup();
    assert.equal(await answer.inputValue(), '需要核对采访范围。');
    await click('检查思路');
    await sheet.waitFor();
    assert((await sheet.innerText()).includes('需要核对采访范围。'));
    await click('取消发送');
    await answer.fill(incorrect);
    assert.equal(sent.length, 0);
    await send({
      a: incorrect,
      response: first,
      direction: '核对依据',
      photo: narrow ? 'small-confirm' : 'confirm',
    });
    await expectText(id('own-reply'), first);
    await shot(narrow ? 'small-feedback' : 'feedback', id('own-feedback'));
    note(
      'PASS 自带题内设置与退出不丢稿，取消零请求，改写并确认一次，核对题干、作答、教学指令和接收方。',
    );
    await btn('针对「核对依据」换题').waitFor();
    await click('按反馈改答');
    assert.equal(await answer.inputValue(), incorrect);
    await answer.fill(revision);
    await field('为什么这样改').fill(changedReason);
    await click('对照原作答');
    await see(incorrect);
    assert.equal(await id('own-feedback').count(), 0);
    await see('改答前的 AI 提问');
    await see(first);
    if (!narrow) await shot('revision', answer);
    if (narrow) {
      await click('选择卡点');
      await click('核对依据');
    }
    await send({ a: revision, need: narrow ? '核对依据' : undefined, response: improved });
    await expectText(id('own-reply'), improved);
    if (!narrow) await shot('followup', id('own-feedback'));
    await send({
      a: revision,
      need: '核对依据',
      label: '换题练习',
      response: transfer,
      chooseDirection: !narrow,
      photo: narrow ? undefined : 'transfer-preview',
    });
    await expectText(id('scratch-question'), transfer);
    assert.equal(await answer.inputValue(), '');
    for (const name of ['检查思路', '查看参考解析', '分步对照', '对照原作答'])
      assert.equal(await btn(name).count(), 0);
    await answer.fill(independent);
    if (!narrow) await shot('transfer', answer);
    await click('请 AI 辅导');
    await send({ topic: 'AI 新题', q: transfer, a: independent, response: checked });
    await expectText(id('own-reply'), checked);
    await see('首次检查前没有看本题提示或解析');
    if (!narrow) await shot('verified', id('own-feedback'));
    await click('原题');
    assert.equal(await answer.inputValue(), revision);
    assert.equal(await field('为什么这样改').inputValue(), changedReason);
    assert.equal(await btn('检查思路').count(), 0);
    await noStorage();
    note('PASS 首次反馈、按反馈改答、重新检查、按卡点换题、新题独立作答与检查，回到原题草稿未变。');
    if (!narrow) {
      await page.setViewportSize({ width: 820, height: 1040 });
      await click('改个条件自测');
      await field('自测题目').fill(manual);
      await click('开始自测');
      assert.equal(await answer.inputValue(), '');
      await click('请 AI 辅导');
      await click('检查思路');
      await see('请先写下你的思路');
      assert.equal(await sheet.count(), 0);
      for (const [i, label] of ['提示一步', '提示方法', '示范中间一步'].entries()) {
        await send({ topic: '自测', q: manual, label, response: hints[i] });
        await expectText(id('own-reply'), hints[i]);
        if (i === 1) await shot('hints', id('own-feedback'));
      }
      assert.equal(await btn('示范中间一步').count(), 0);
      await answer.fill(selfAnswer);
      await btn('提示一步').waitFor();
      await click('换题练习');
      await sheet.waitFor();
      assert((await sheet.innerText()).includes('替换上一道 AI 新题'));
      await click('取消发送');
      const late = '不应覆盖下一道题的模拟回复。';
      await send({ topic: '自测', q: manual, a: selfAnswer, response: late, stop: true });
      await click('AI 新题');
      await page.waitForTimeout(800);
      assert.equal(await answer.inputValue(), independent);
      assert.equal(await page.getByText(late).count(), 0);
      await click('自测');
      assert.equal(await answer.inputValue(), selfAnswer);
      await click('请 AI 辅导');
      await click('提示一步');
      await sheet.waitFor();
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'hidden' });
      await click('修改题目');
      await field('自测题目').fill('请分析 学号12345678');
      await click('保存题目');
      assert.equal(await answer.inputValue(), selfAnswer);
      await click('请 AI 辅导');
      await click('检查思路');
      await see('请先删去题目或作答中的身份信息');
      assert.equal(await sheet.count(), 0);
      await click('修改题目');
      await field('自测题目').fill(manual);
      await click('保存题目');
      await click('请 AI 辅导');
      await click('检查思路');
      await sheet.waitFor();
      // Simulate the OS hiding a tab, including when a preview is still visible.
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await sheet.waitFor({ state: 'hidden' });
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      assert.equal(await btn('检查思路').count(), 0);
      await ctx.setOffline(true);
      await click('检查这一步');
      await id('local-feedback').waitFor();
      assert.equal(await answer.inputValue(), selfAnswer);
      await click('AI 新题');
      assert.equal(await answer.inputValue(), independent);
      await click('检查这一步');
      await id('local-feedback').waitFor();
      await shot('offline-after', id('local-feedback'));
      assert.equal(sent.length, 8);
      await ctx.setOffline(false);
      await click('请 AI 辅导');
      await see('用自己的 API 练习');
      assert.equal(await field('API 密钥').inputValue(), '');
      await page.getByRole('button', { name: '返回', exact: true }).last().click();
      note(
        'PASS 手写自测不附原题、三级提示、替换预警、停止后迟到、脱敏前拦截、后台撤销预览和断网续做。',
      );
    } else {
      // The last line and the confirm/cancel controls must stay reachable even in
      // a short viewport with enlarged text. Use an unrelated, unlisted prompt.
      await click('清空并退出');
      await click('用自己的题练');
      const longQuestion = '审阅下列伪代码并判断是否存在重复步骤。\n'.padEnd(1796, '甲') + '题干末行';
      const longAnswer = '第一步只处理当前元素。\n'.padEnd(796, '乙') + '作答末行';
      await field('题目').fill(longQuestion);
      await click('开始练习');
      await answer.fill(longAnswer);
      assert.equal(await btn('检查思路').count(), 0);
      await click('请 AI 辅导');
      await page.setViewportSize({ width: 320, height: 525 });
      await click('检查思路');
      await sheet.waitFor();
      const contents = await sheet.innerText();
      assert(contents.includes(longQuestion) && contents.includes(longAnswer));
      await center(btn('确认发送一次'));
      const bounds = await btn('确认发送一次').boundingBox();
      assert(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 526);
      await btn('下一屏').waitFor();
      await shot('long', btn('取消发送'));
      const readPosition = () =>
        id('send-review-scroll').evaluate((el) => ({
          top: el.scrollTop,
          height: el.clientHeight,
          all: el.scrollHeight,
        }));
      const start = await readPosition();
      assert.equal(start.top, 0);
      await btn('下一屏').focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(140);
      const pageTwo = await readPosition();
      assert(pageTwo.top > 0 && pageTwo.top < pageTwo.height);
      let last = pageTwo;
      let turns = 1;
      while (last.top + last.height < last.all - 2 && turns < 90) {
        await click('下一屏');
        const position = await readPosition();
        assert(
          position.top > last.top && position.top - last.top < last.height,
          JSON.stringify({ turns, last, position }),
        );
        last = position;
        turns++;
      }
      assert(last.top + last.height >= last.all - 2);
      await btn('回开头').waitFor();
      await shot('long-end', btn('回开头'));
      await click('回开头');
      await btn('下一屏').waitFor();
      assert.equal((await readPosition()).top, 0);
      note('PASS 预览键盘翻页、连续向下 ' + turns + ' 次读到教学指令末行，回开头恢复原位。');
      await click('取消发送');
      assert.equal(await answer.inputValue(), longAnswer);
      assert.equal(await id('scratch-question').innerText(), longQuestion);
      assert.equal(sent.length, 4);
      await click('检查思路');
      await sheet.waitFor();
      // A keyboard edit can arrive after preview opens. Revoke that preview too.
      await answer.fill('我想改写最后一步。');
      await sheet.waitFor({ state: 'hidden' });
      assert.equal(await btn('确认发送一次').count(), 0);
      assert.equal(sent.length, 4);
      await page.setViewportSize({ width: size.width, height: size.height });
      await click('辅导设置');
      await click('关闭并清除密钥');
      await page.getByRole('button', { name: '返回', exact: true }).last().click();
      assert.equal(await btn('检查思路').count(), 0);
      assert.equal(await answer.inputValue(), '我想改写最后一步。');
      assert.equal(sent.length, 4);
      note(
        'PASS 320 × 525 大字，1800 字题干和 800 字草稿都可预览，取消保留全文，预览期间编辑使旧确认作废。',
      );
    }
    await noStorage();
    assert.deepEqual(unexpected, []);
    await click('清空并退出');
    await see('AI 辅导已关闭');
    await click('用自己的题练');
    assert.equal(await field('题目').inputValue(), '');
    assert.equal(await id('own-feedback').count(), 0);
    await page.reload();
    await id('home-scroll').waitFor();
    await noStorage();
    assert.equal(sent.length, events.length);
    assert.deepEqual(unexpected, []);
    results.push({
      size,
      tablet: !narrow,
      longPreview: narrow
        ? { width: 320, height: 525, question: 1800, answer: 800, cancelled: true, editRevoked: true }
        : undefined,
      shots,
      events,
      intercepted: sent.length,
      unexpected,
      storageChecked: true,
      emptyAfterExit: true,
    });
    note(
      'PASS ' +
        size.width +
        'px · ' +
        sent.length +
        ' 次本机截获的模拟请求。没有其他请求、存储残留或越界按钮。',
    );
  } catch (error) {
    failure = error;
  } finally {
    await ui.finish(failure);
  }
}
await run(false);
await run(true);
writeFileSync(
  root + 'own-ai.json',
  JSON.stringify(
    { mode: '本机浏览器拦截，全为合成示例，不接触真实服务。', examples, results },
    null,
    2,
  ) + '\n',
);
