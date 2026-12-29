import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openUI } from './ui-kit.mjs';
import { originals } from '../apps/mobile/src/materials/catalog/original.ts';
import { nextTeachingMove } from '../apps/mobile/src/materials/tutor/teaching.ts';
import { stepsOf } from '../apps/mobile/src/materials/tutor/scaffold.ts';

const output = 'artifacts/ai-tutor/';
mkdirSync(output + 'screens', { recursive: true });
const write = (name, data) =>
  writeFileSync(output + name + '.json', JSON.stringify(data, null, 2) + '\n');
const question =
  '学校只采访了参与布展的志愿者，受访者都说喜欢展览。能据此断定全校同学都喜欢这次展览吗？';
const reference = [
  '受访者是参与布展的志愿者。',
  '样本没有覆盖其他学生。',
  '还需听取其他学生的看法，才能判断他们的态度。',
];
const original = '受访者都喜欢。\n所以全校同学都喜欢。';
const revision = '不能这样推断。样本只覆盖了布展志愿者，其他学生的看法还不清楚。';
const prediction = '我猜可以直接推广。';
const reason = '我把参与布展的人当成了所有学生。';
const transfer = '学校只采访了参与布展的志愿者，受访者都说喜欢展览。能据此说明受访者都到过展览现场吗？';
const service = 'https://tutor.example.test/v1/chat/completions';
const secrets = [
  question,
  ...reference,
  original,
  revision,
  prediction,
  reason,
  transfer,
  'synthetic-scratch-local',
  '模拟答复仅供本地核对',
];
const report = { sample: { question, reference, original, revision, reason, prediction, transfer } };
const common = ['读懂题意', '找个方法', '核对依据'];
const newPrompt = '某读书会只公布了一份年度活动计划。能断定每次活动都如期举行吗？请说明理由。';

async function run(narrow = false) {
  const sizes = narrow
    ? { width: 320, height: 780, dark: true, scale: 1.3 }
    : { width: 390, height: 844 };
  const ui = await openUI('ai-tutor-universal' + (narrow ? '-small' : ''), {
    ...sizes,
    serviceWorker: false,
  });
  const { ctx, page, click, btn, tap, id, see, note } = ui;
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const answer = field('我的作答');
  const current = () => id('local-prompt').innerText();
  let failure;
  const sent = [],
    outbound = [];
  const shot = async (name, loc) => {
    if (loc)
      await loc.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(160);
    const leaks = await page.evaluate(() =>
      [...document.querySelectorAll('textarea,[role=button],[data-testid="local-feedback"]')]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return (
            b.width > 0 &&
            el.checkVisibility() &&
            (b.left < -1 || b.right > innerWidth + 1) &&
            !el.closest('[aria-hidden=true]')
          );
        })
        .map((el) => el.getAttribute('aria-label')),
    );
    assert.deepEqual(leaks, [], name);
    assert.equal(await field('API 密钥').count(), 0);
    await page.screenshot({ path: output + 'screens/' + name + '.png' });
  };
  const check = async () => {
    await click(/^检查这一步$|^检查改答$/);
    return current();
  };
  const visibleText = async () => page.locator('body').innerText();
  const notStored = async () => {
    const state = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage, location.href, history.state]),
    );
    for (const x of secrets) assert(!state.includes(x), 'A local value escaped the exercise.');
  };
  const search = async (item) => {
    await field('搜索练习').fill(item.title);
    await tap('link-study:' + item.id);
    await answer.waitFor();
  };
  try {
    await ctx.route(/^https?:/, async (route) => {
      const r = route.request();
      if (r.url().startsWith(ui.url + '/')) return route.continue();
      if (r.url() !== service) {
        outbound.push(new URL(r.url()).hostname);
        return route.abort();
      }
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization,cache-control,content-type',
        'Access-Control-Allow-Methods': 'POST,OPTIONS',
      };
      if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
      sent.push(r.postDataJSON());
      return route.fulfill({
        headers,
        json: {
          choices: [{ message: { content: sent.length === 1 ? '模拟答复仅供本地核对' : newPrompt } }],
        },
      });
    });
    await click('跳过，直接进入');
    await tap('tab-Library');
    await click('练习室');
    await see('AI 辅导已关闭');
    await ctx.setOffline(true);
    if (!narrow) await shot('universal-room');
    await btn('用自己的题练').focus();
    await page.keyboard.press('Enter');
    await field('题目').fill('    ');
    assert(await btn('开始练习').isDisabled());
    await field('题目').fill(question);
    await click('添加参考解析（选填）');
    await field('参考解析').fill(reference.join('\n'));
    await click('开始练习');
    await answer.waitFor();
    assert.equal(await answer.inputValue(), '');
    assert.equal(await btn('分步对照').count(), 0);
    await click('选择卡点');
    if (!narrow) await shot('universal-choose', btn('找个方法'));
    await click('读懂题意');
    const start = await current();
    assert.match(start, /全校同学/);
    await click('再给个提示');
    const method = await current();
    await click('演示一步');
    const demo = await current();
    assert.equal(new Set([start, method, demo]).size, 3);
    for (const s of reference) assert(!(await visibleText()).includes(s));
    await answer.fill(original);
    const prompt = await check();
    assert.match(prompt, /前两步.*依据/);
    if (!narrow) await shot('universal-bridge', id('local-feedback'));
    await click('分步对照');
    assert.equal(await id('comparison-step').count(), 0);
    await click('看这一步');
    assert.equal(await id('comparison-step').innerText(), reference[0]);
    assert(!(await visibleText()).includes(reference[1]));
    await click('继续下一步');
    await field('我的预测').fill(prediction);
    assert(!(await visibleText()).includes(reference[1]));
    if (!narrow) await shot('universal-predict', field('我的预测'));
    await btn('看这一步').focus();
    await page.keyboard.press('Enter');
    assert.equal(await id('comparison-step').innerText(), reference[1]);
    assert(!(await visibleText()).includes(reference[2]));
    if (narrow) await shot('universal-small', id('comparison-step'));
    else await shot('universal-compare', id('comparison-step'));
    await click('从这步改');
    await see('回到第 2 步');
    assert.equal(await answer.inputValue(), original);
    assert.equal(await field('为什么这样改').count(), 0);
    await answer.fill(revision);
    await field('为什么这样改').fill(reason);
    const feedback = await check();
    assert(!feedback.includes('受访者都喜欢'));
    assert.match(feedback, /换一个条件/);
    await click('对照原作答');
    await see('受访者都喜欢');
    if (!narrow) await shot('universal-revise', field('为什么这样改'));
    await click('改个条件自测');
    assert.equal(await field('自测题目').inputValue(), question);
    assert(await btn('开始自测').isDisabled());
    await field('自测题目').fill(transfer);
    await click('开始自测');
    await answer.waitFor();
    assert.equal(await answer.inputValue(), '');
    assert.equal(await field('为什么这样改').count(), 0);
    assert.equal(await btn('查看参考解析').count(), 0);
    assert.equal(await id('local-prompt').count(), 0);
    await answer.fill('还需要知道这些志愿者是在线参与还是到场参与。');
    const followup = await check();
    assert.match(followup, /两种可能/);
    await see('首次检查前没有看本题提示或解析');
    if (!narrow) await shot('universal-transfer', id('local-feedback'));
    await click('原题');
    assert.equal(await field('为什么这样改').inputValue(), reason);
    assert.equal(await answer.inputValue(), revision);
    await notStored();
    await page.keyboard.press('Escape');
    await field('搜索练习').waitFor();
    await click('用自己的题练');
    assert.equal(await field('题目').inputValue(), '');
    await field('题目').fill('两人合做一份海报，甲可以完成一半。还缺哪些条件才能算出共同用时？');
    await click('开始练习');
    await answer.fill('我不会做');
    assert.equal(await btn('保留这版再改').count(), 0);
    await answer.fill('甲能完成一半。\n另一半交给乙。\n两人用时相同。');
    assert.match(await check(), /前两步/);
    await click('核对第 2、3 步');
    assert.match(await current(), /另一半交给乙.*两人用时相同/);
    if (!narrow) await shot('universal-next-pair', id('local-feedback'));
    await click('保留这版再改');
    await answer.fill('需要知道两人各自的工作效率和是否可以同时做。');
    await field('为什么这样改').fill('知道完成比例，仍然不知道速度。');
    assert.match(await check(), /换一个条件/);
    if (!narrow) await shot('universal-no-answer', field('为什么这样改'));
    await click('清空并退出');
    await notStored();
    assert.equal(sent.length, 0);
    note(
      'PASS 题库外材料题 · 三层提示、连接前两步、逐段预测与第 2 步改答、自测隔离、键盘退出和重进清空',
    );
    if (narrow) return;
    Object.assign(report.sample, { start, method, demo, prompt, feedback, followup });
    const seen = [];
    for (const [n, item] of originals.entries()) {
      await search(item);
      const need = common[n % common.length];
      await click('选择卡点');
      await click(need);
      const ask = await current();
      assert.equal(ask, nextTeachingMove({ id: item.id, topic: '例题', answer: '', need }).prompt);
      await answer.fill('我先写下一步，再核对理由。');
      await click('分步对照');
      await click('看这一步');
      const first = await id('comparison-step').innerText();
      assert.equal(first, stepsOf(item.exercise.solution)[0]);
      await click('从这步改');
      await answer.fill('这是改写后的第一步。');
      await field('为什么这样改').fill(reason);
      await click('继续做自测');
      assert.equal(await answer.inputValue(), '');
      assert.equal(await field('为什么这样改').count(), 0);
      await click('给我起步提示');
      const followup = await current();
      assert.equal(followup, nextTeachingMove({ id: item.id, topic: '自测', answer: '' }).prompt);
      await answer.fill('根据条件的变化，我要重新检查第一步。');
      await check();
      await see('首次检查前看过本题提示或解析');
      seen.push({ id: item.id, title: item.title, need, ask, first, followup });
      await click('返回');
    }
    assert.equal(new Set(seen.map((r) => r.id)).size, 25);
    write('universal-coverage', seen);
    note('PASS 25 组题逐项浏览器操作 · 选择卡点、首段核对、改写、换题、空白自测提示和再作答。');
    await notStored();
    assert.equal(sent.length, 0);
    await ctx.setOffline(false);
    await page.setViewportSize({ width: 760, height: 990 });
    await click('AI 辅导设置');
    await click('自定义兼容接口');
    await field('HTTPS 接口地址').fill('https://tutor.example.test/v1');
    await field('模型名称').fill('local-simulation');
    await field('API 密钥').fill('synthetic-scratch-local');
    await click('仅本次会话开启');
    await see('已启用');
    await click('用自己的题练');
    await field('题目').fill(question);
    await click('开始练习');
    await answer.fill(original);
    await check();
    assert.equal(await btn('检查思路').count(), 0);
    await click('清空并退出');
    assert.equal(sent.length, 0);
    const item = originals.find((x) => x.id === 'practice-source');
    await search(item);
    await answer.fill(original);
    await click('分步对照');
    await field('我的预测').fill(prediction);
    await click('看这一步');
    await click('从这步改');
    const now = '启事只能说明活动计划，不能证明实际举行。';
    await answer.fill(now);
    await field('为什么这样改').fill(reason);
    await click('选择卡点');
    await click('找个方法');
    await click('检查思路');
    await see('发送前确认');
    await click('取消发送');
    await click('选择卡点');
    await click('核对依据');
    await click('检查思路');
    const preview = await id('send-sheet').innerText();
    assert(preview.includes('本次帮我核对依据'));
    assert(!preview.includes('本次帮我找个方法'));
    assert.equal(sent.length, 0);
    await click('确认发送一次');
    await see('模拟答复仅供本地核对');
    assert.equal(sent.length, 1);
    const [{ messages }] = sent;
    assert.equal(messages.length, 2);
    assert(preview.includes(messages[0].content));
    assert.deepEqual(JSON.parse(messages[1].content), { 题目: item.exercise.question, 作答: now });
    for (const x of [...secrets, item.exercise.answer, item.exercise.solution, item.exercise.concept]) {
      assert(!JSON.stringify(sent).includes(x));
      assert(!preview.includes(x));
    }
    await notStored();
    assert.deepEqual(outbound, []);
    note(
      'PASS 已开启模拟配置，自带题未选 AI 时零请求。题库题取消并换卡点，只发送最新预览，未附带原作答、参考解析、预测或改答理由。',
    );
    await click('换题练习');
    await see('发送前确认');
    assert.equal(sent.length, 1);
    await click('确认发送一次');
    await see(newPrompt);
    assert.equal(sent.length, 2);
    assert.equal(await answer.inputValue(), '');
    await ctx.setOffline(true);
    await click('给我起步提示');
    const verify = await current();
    assert.match(verify, /先核对新题/);
    await answer.fill('我找到了计划的发布日期。卡在如何验证活动真的举行过。');
    const focused = await check();
    assert.match(focused, /卡在如何验证/);
    assert.notEqual(focused, verify);
    assert.equal(await btn('分步对照').count(), 0);
    assert.equal(sent.length, 2);
    await shot('universal-model-question', id('local-feedback'));
    await notStored();
    await click('例题');
    assert.equal(await answer.inputValue(), now);
    note('PASS 另行预览确认后收到模拟新题。断网后能回应明说的卡点，未套用原解析或自动发出请求。');
    Object.assign(report, {
      coverage: seen.length,
      ownWithoutConsentRequests: 0,
      preview,
      messages,
      intercepted: sent.length,
      modelQuestion: {
        source: '本机拦截模拟',
        question: newPrompt,
        verify,
        focused,
        automaticRequests: 0,
      },
      unexpected: outbound,
    });
  } catch (error) {
    failure = error;
  } finally {
    await ui.finish(failure);
  }
}
await run(true);
await run();
write('universal', report);
