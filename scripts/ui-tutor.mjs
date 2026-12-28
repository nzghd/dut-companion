import assert from 'node:assert/strict';
import { openUI } from './ui-kit.mjs';
const variant = process.env.LARGE_TUTOR === '1';
const stage = process.env.STAGE || 'materials-v12/tutor' + (variant ? '-large' : '');
const { page, ctx, shot, click, tap, see, state, note, finish, btn } = await openUI(stage, {
  width: variant ? 320 : 360,
  height: 800,
  dark: variant,
  scale: variant ? 1.3 : 1,
  serviceWorker: false,
});
let error;
try {
  // Browser fixture: do not send even artificial credentials to external services.
  const service = 'https://tutor.example.test/v1/chat/completions';
  const outbound = [];
  const marker = 'demo.invalid.credential';
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const enter = async (label, value) => field(label).fill(value);
  const calls = [];
  let block = false;
  await ctx.route(/^https:/, async (route) => {
    const request = route.request();
    outbound.push(request.url());
    note('Intercepted test endpoint ' + request.method() + ' ' + new URL(request.url()).hostname);
    if (request.url() !== service) return route.abort();
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization,cache-control,content-type',
      'Access-Control-Allow-Methods': 'POST,OPTIONS',
      'Content-Type': 'application/json',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
    const data = request.postDataJSON();
    calls.push({ data, method: request.method(), requestHeaders: request.headers() });
    if (block) await new Promise((resolve) => setTimeout(resolve, 600));
    return route
      .fulfill({
        headers,
        status: 200,
        json: {
          choices: [
            {
              message: {
                role: 'assistant',
                content: [
                  '测试反馈一，请先计算主机位数。',
                  '测试变式，换成 /28 如何计算？',
                  '测试反馈三，记得去掉两个保留地址。',
                  '测试取消结果',
                ][calls.length - 1],
              },
            },
          ],
        },
      })
      .catch(() => {});
  });
  async function notStored() {
    const storage = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage, history.state, location.href]),
    );
    for (const token of [marker, '演示答案', '测试变式', '测试反馈', 'tutor.example.test']) {
      assert(!storage.includes(token));
      assert(!JSON.stringify(await state()).includes(token));
    }
    assert(!(await page.locator('body').innerText()).includes(marker));
  }
  await click('跳过，直接进入');
  await tap('tab-Library');
  await click('练习室');
  await see('AI 辅导已关闭');
  await shot('01-room');
  await click('AI 辅导设置');
  await see('用自己的 API');
  assert.equal(await field('模型名称').inputValue(), 'deepseek-flash');
  await shot('02-settings-default');
  await enter('API 密钥', marker);
  await click('百炼 · 北京');
  assert.equal(await field('API 密钥').inputValue(), '');
  assert.equal(await field('模型名称').inputValue(), 'qwen-plus');
  await click('自定义兼容接口');
  await enter('HTTPS 接口地址', 'http://unsafe.example.test');
  await enter('模型名称', 'example-model');
  await enter('API 密钥', marker);
  await click('仅本次会话开启');
  await see('请输入可信');
  await enter('HTTPS 接口地址', 'https://tutor.example.test/v1');
  assert.equal(await field('API 密钥').inputValue(), '');
  await enter('API 密钥', marker);
  await click('仅本次会话开启');
  await see('已启用');
  await notStored();
  assert.deepEqual(outbound, []);
  note(
    'Default off. Provider/endpoint changes clear drafts, invalid HTTP rejected, enabling makes zero requests.',
  );
  await enter('搜索练习', '计网 IP');
  await tap('link-study:practice-ip');
  await see('主机地址为');
  await click('检查思路');
  await see('请先写下你的思路');
  const draft = '演示答案：每块有 64 个地址。';
  await enter('我的作答', draft);
  await click('提示一步');
  await see('发送前确认');
  await click('取消发送');
  assert.equal(outbound.length, 0);
  await click('提示一步');
  await see('发送前确认');
  await enter('我的作答', draft + ' ');
  assert.equal(await btn('确认发送一次').count(), 0);
  await click('提示一步');
  await see('发送前确认');
  await btn('确认发送一次').evaluate((n) => n.scrollIntoView({ block: 'end' }));
  await shot('03-consent');
  assert.equal(outbound.length, 0);
  await click('确认发送一次');
  await see('测试反馈一');
  assert.equal(calls.length, 1);
  const { data, method, requestHeaders } = calls[0];
  assert.equal(method, 'POST');
  assert.equal(requestHeaders.authorization, 'Bearer ' + marker);
  assert(!requestHeaders.cookie && !requestHeaders.referer);
  assert.deepEqual(Object.keys(data).sort(), ['max_tokens', 'messages', 'model', 'stream']);
  assert.equal(data.model, 'example-model');
  const content = JSON.parse(data.messages[1].content);
  assert.deepEqual(Object.keys(content).sort(), ['作答', '题目']);
  assert.equal(content.作答, draft);
  assert(content.题目.includes('192.0.2.150/26'));
  for (const absent of [marker, '192.0.2.191', 'favorites', 'campus', 'profile', 'practice-ip'])
    assert(!JSON.stringify(data).includes(absent));
  await notStored();
  note(
    'Edits and cancellation invalidate previews. One confirmed POST with only the reviewed prompt and model, no cookie, referrer or private records.',
  );
  await click('换题练习');
  await click('确认发送一次');
  await see('测试变式');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-testid="study-detail-scroll"]')].some(
      (n) => n.offsetWidth > 0 && n.scrollTop === 0,
    ),
  );
  assert.equal(await field('我的作答').inputValue(), '');
  await enter('我的作答', '演示答案：14 个地址。');
  await click('检查思路');
  await click('确认发送一次');
  await see('测试反馈三');
  assert(JSON.parse(calls[2].data.messages[1].content).题目.includes('测试变式'));
  assert(!calls[2].data.messages[1].content.includes('64 个地址'));
  await click('例题');
  assert.equal((await field('我的作答').inputValue()).trim(), draft);
  block = true;
  await click('检查思路');
  await click('确认发送一次');
  await click('停止等待');
  await see('已停止等待');
  await page.waitForTimeout(750);
  assert.equal(await page.getByText('测试取消结果').count(), 0);
  assert(outbound.every((u) => u === service));
  await notStored();
  note(
    'Variation uses a separate draft. Only explicitly selected problem is checked. Cancelled response is ignored.',
  );
  await click('设置');
  await click('关闭并清除密钥');
  await see('AI 辅导已关闭');
  await click('返回');
  await see('已关闭 · 不影响离线练习');
  await click('去设置');
  await enter('API 密钥', marker);
  await click('仅本次会话开启');
  await see('deepseek-flash');
  await notStored();
  const n = calls.length;
  await page.reload();
  await see('常用入口');
  await tap('tab-Library');
  await click('练习室');
  await see('AI 辅导已关闭');
  assert.equal(calls.length, n);
  await notStored();
  note(
    'Session can be cleared by hand. Reload always starts disabled. No API key, host, answer or reply in Web Storage/history.',
  );
} catch (e) {
  error = e;
} finally {
  await finish(error);
}
