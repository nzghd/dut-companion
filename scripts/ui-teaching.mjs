import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openUI } from './ui-kit.mjs';
import { nextTeachingMove } from '../apps/mobile/src/materials/tutor/teaching.ts';
import { originals } from '../apps/mobile/src/materials/catalog/original.ts';

const output = 'artifacts/ai-tutor';
mkdirSync(output + '/screens', { recursive: true });
const write = (name, data) =>
  writeFileSync(output + '/' + name + '.json', JSON.stringify(data, null, 2) + '\n');
// Synthetic turns for five original practice sets, independent of any local research files.
const samples = [
  {
    caseId: 'T01',
    exerciseId: 'practice-rank',
    topic: '例题',
    student: '方程数等于未知量个数，所以一定有唯一解。',
  },
  {
    caseId: 'T02',
    exerciseId: 'practice-rank',
    topic: '例题',
    student: '第二式重复了，所以 3−2=1。',
  },
  {
    caseId: 'T03',
    exerciseId: 'practice-conditional',
    topic: '例题',
    student: '东线 60 人里有 6 人迟到，答案是 6/60。',
  },
  {
    caseId: 'T04',
    exerciseId: 'practice-conditional',
    topic: '自测',
    student: '和例题一样，还是 6/14。',
  },
  {
    caseId: 'T05',
    exerciseId: 'practice-ip',
    topic: '例题',
    student: '64 个地址，所以可以接 64 台普通主机。',
  },
  {
    caseId: 'T06',
    exerciseId: 'practice-ip',
    topic: '自测',
    student: '总数 32，普通主机可用 30 个。',
  },
  {
    caseId: 'T07',
    exerciseId: 'practice-sql',
    topic: '例题',
    student: '在 WHERE 后面加 COUNT(*) >= 3。',
  },
  {
    caseId: 'T08',
    exerciseId: 'practice-sql',
    topic: '自测',
    student: '有五条成绩，所以 n=5。',
  },
  {
    caseId: 'T09',
    exerciseId: 'practice-force',
    topic: '例题',
    student: '动摩擦力是 0.20×2=0.4 N。',
  },
  {
    caseId: 'T10',
    exerciseId: 'practice-force',
    topic: '自测',
    student: '车仍然向右，所以加速度也向右。',
  },
];
assert.equal(samples.length, 10);
// Each pair is a second synthetic turn and the scope limit to report alongside it.
const revisions = [
  ['第二式是第一式的两倍，只有两个独立条件', '只核对明确的行关系，未验证任意消元过程。'],
  ['相容，z=t，y=1+t，x=2-2t，t∈R', '识别常用 t 参数写法，换参后的等价表达需对照。'],
  ['全部迟到者共14人，抽到东线是6/14=3/7', '不能只凭分数推断学生是否理解反向条件。'],
  ['只从东线60人里抽，6人迟到，概率6/60=10%', '未自动判断近似小数的舍入误差。'],
  ['要扣掉网络地址和广播地址，剩62个', '数量正确仍需补写范围和两个边界。'],
  ['这一组从128开始，广播地址192.0.2.159，可用30个', '只处理题设中的常规子网，不推广到特殊前缀。'],
  [
    'SELECT course, COUNT(*) AS n FROM records WHERE score >= 60 GROUP BY course HAVING COUNT(*) >= 3',
    '不执行 SQL，复杂子查询与其他等价写法需人工核验。',
  ],
  ['会出现，59和NULL都不通过，保留60、79、90，n=3', '能核对筛选结果，不能推断学生已理解三值逻辑。'],
  ['竖直平衡，支持力为20 N', '还需补写摩擦力、合力与加速度方向。'],
  ['仍向右滑动时，摩擦力4 N向左，加速度2 m/s²向左', '仅限仍在滑动的阶段，停下后需另作受力分析。'],
];
const reports = [];
const ui = await openUI('ai-tutor-teaching', { width: 390, height: 844, serviceWorker: false });
const { page, ctx, see, click, tap, id, note, btn } = ui;
const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const answer = field('我的作答');
const prompt = () => id('local-prompt').innerText();
const service = 'https://tutor.example.test/v1/chat/completions';
const marker = 'synthetic-only-local';
const calls = [];
let failure,
  mode = 'response';
const feedback = '本机模拟反馈：你已经扣除了首尾。可用范围的起点该怎么写？';
const shot = async (name, element) => {
  if (element)
    await element.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(240);
  assert(!(await page.locator('body').innerText()).includes(marker));
  assert.equal(await field('API 密钥').count(), 0);
  const overflow = await page.evaluate(() =>
    [...document.querySelectorAll('textarea,[role=button],[data-testid="local-feedback"]')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.right > innerWidth + 2 || r.left < -2) && el.checkVisibility();
      })
      .map((el) => el.getAttribute('aria-label')),
  );
  assert.deepEqual(overflow, []);
  await page.screenshot({ path: output + '/screens/' + name + '.png' });
};
const search = async (key) => {
  const title = originals.find((x) => x.id === key).title;
  await field('搜索练习').fill(title);
  await tap('link-study:' + key);
  await answer.waitFor();
};
const check = async (text) => {
  await answer.fill(text);
  await click(/^检查这一步$|^检查改答$/);
  return prompt();
};
const room = async () => {
  await tap('tab-Library');
  await click('练习室');
  await see('AI 辅导已关闭');
};
const stored = async () => {
  const data = await page.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage, history.state, location.href]),
  );
  for (const token of [
    marker,
    feedback,
    'tutor.example.test',
    '扣掉网络地址',
    ...samples.map((x) => x.student),
  ])
    assert(!data.includes(token));
};
try {
  await ctx.route(/^https?:/, async (route) => {
    const req = route.request();
    if (req.url().startsWith(ui.url + '/')) return route.continue();
    if (req.url() !== service) return route.abort();
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization,cache-control,content-type',
      'Access-Control-Allow-Methods': 'POST,OPTIONS',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
    assert.equal(req.method(), 'POST');
    calls.push(req.postDataJSON());
    const reply = mode === 'late' ? '旧回复不可见' : mode === 'bad' ? '' : feedback;
    if (mode === 'late') await new Promise((r) => setTimeout(r, 800));
    return route
      .fulfill({
        status: 200,
        headers,
        json: { choices: [{ message: { role: 'assistant', content: reply } }] },
      })
      .catch(() => {});
  });
  await click('跳过，直接进入');
  await room();
  await ctx.setOffline(true);
  for (const [i, c] of samples.entries()) {
    await search(c.exerciseId);
    if (c.topic === '自测') await click('自测');
    assert.equal(await answer.inputValue(), '');
    assert.equal(await id('local-prompt').count(), 0);
    const first = await check(c.student);
    const expected = nextTeachingMove({ id: c.exerciseId, topic: c.topic, answer: c.student });
    assert.equal(first, expected.prompt);
    assert.equal(expected.status, [1, 5].includes(i) ? 'partial' : 'misconception');
    await shot(c.caseId, id('local-feedback'));
    await click('再给个提示');
    const method = await prompt();
    await click('演示一步');
    const demo = await prompt();
    assert.equal(new Set([first, method, demo]).size, 3);
    const [revision, limit] = revisions[i];
    const corrected = await check(revision);
    assert.notEqual(first, corrected);
    const revised = nextTeachingMove({ id: c.exerciseId, topic: c.topic, answer: revision });
    assert.equal(revised.prompt, corrected);
    assert.equal(revised.status, [0, 4, 8].includes(i) ? 'partial' : 'complete');
    await shot(c.caseId + '-edit', id('local-feedback'));
    reports.push({
      ...c,
      first,
      method,
      demo,
      revision,
      corrected,
      limit,
      diagnosed: expected.status,
      revised: revised.status,
    });
    note(c.caseId + ' ' + expected.status + ' → ' + revised.status + ' | ' + first);
    if (c.caseId === 'T05') {
      await click('继续做自测');
      assert.equal(await answer.inputValue(), '');
      assert.equal(await id('local-prompt').count(), 0);
      const t = await check('广播地址192.0.2.159，可用30个');
      assert.match(t, /广播地址和可用数都相符/);
      await shot('transfer', id('local-feedback'));
      await click('做一道变式');
      assert.equal(await answer.inputValue(), '');
      await click('给我起步提示');
      await click('再给个提示');
      const different = await prompt();
      await click('例题');
      assert.equal(await answer.inputValue(), revision);
      assert.equal(await prompt(), corrected);
      await click('自测');
      assert.equal(await prompt(), t);
      await click('变式');
      assert.equal(await prompt(), different);
      await click('查看变式解析');
      await see('203.0.113.47');
      await shot('variant', page.getByText('主机位 4 位', { exact: false }).first());
      await click('跳过本题');
      continue;
    }
    await click('返回');
  }
  await stored();
  assert.equal(calls.length, 0);
  write('cases', reports);
  note(
    'Offline: 10 first turns, second and third hints, corrections, /27 transfer, topic isolation and exit.',
  );

  await page.setViewportSize({ width: 320, height: 680 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await search('practice-ip');
  await btn('给我起步提示').focus();
  await page.keyboard.press('Enter');
  assert.match(await prompt(), /32 位地址.*留给主机/);
  await shot('small-dark', id('local-feedback'));
  await page.goBack();
  await field('搜索练习').waitFor();
  await page.setViewportSize({ width: 810, height: 1080 });
  await page.emulateMedia({ colorScheme: 'light' });
  await search('practice-ip');
  assert.equal(await answer.inputValue(), '');
  await check(samples[4].student);
  await shot('tablet', id('local-feedback'));
  await ctx.setOffline(false);
  await click('去设置');
  await click('自定义兼容接口');
  await field('HTTPS 接口地址').fill('https://tutor.example.test/v1');
  await field('模型名称').fill('local-simulation');
  await field('API 密钥').fill(marker);
  await click('仅本次会话开启');
  await click('检查思路');
  await see('发送前确认');
  await click('取消发送');
  assert.equal(calls.length, 0);
  const amended = revisions[4][0];
  await answer.fill(amended);
  await click('检查思路');
  await see('发送前确认');
  const sheet = id('send-sheet');
  const reviewed = await sheet.innerText();
  assert(
    reviewed.includes(service) &&
      reviewed.includes('local-simulation') &&
      reviewed.includes(amended) &&
      reviewed.includes('可能产生费用'),
  );
  assert(!reviewed.includes(samples[4].student));
  await shot('preview');
  await click('确认发送一次');
  await see('本机模拟反馈');
  assert.equal(calls.length, 1);
  const { messages, model } = calls[0],
    payload = JSON.parse(messages[1].content);
  assert.deepEqual(payload, {
    题目: originals.find((x) => x.id === 'practice-ip').exercise.question,
    作答: amended,
  });
  assert.equal(model, 'local-simulation');
  assert(reviewed.includes(messages[0].content) && reviewed.includes(payload.题目));
  assert.deepEqual(Object.keys(calls[0]).sort(), ['max_tokens', 'messages', 'model', 'stream']);
  await shot('reply', page.getByText(feedback, { exact: true }).first());
  write('preview', {
    mode: '本机拦截模拟，未连接服务商',
    afterCancel: 0,
    afterConfirm: calls.length,
    preview: reviewed,
    body: calls[0],
    feedback,
  });
  await stored();
  mode = 'bad';
  await click('提示一步');
  await click('确认发送一次');
  await see('未收到可展示');
  assert.equal(calls.length, 2);
  await click('检查改答');
  await see('可用范围从哪到哪');
  mode = 'late';
  await click('检查思路');
  await click('确认发送一次');
  await page.waitForTimeout(160);
  await click('停止等待');
  await click('自测');
  await page.waitForTimeout(900);
  assert.equal(calls.length, 3);
  assert(!(await ui.text()).includes('旧回复不可见'));
  await click('提示一步');
  await see('发送前确认');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await see('已关闭 · 不影响离线练习');
  assert.equal(await btn('确认发送一次').count(), 0);
  await click('给我起步提示');
  assert.match(await prompt(), /27/);
  await stored();
  await page.reload();
  await see('常用入口');
  await room();
  await search('practice-ip');
  assert.equal(await answer.inputValue(), '');
  assert.equal(await id('local-prompt').count(), 0);
  await stored();
  assert.equal(calls.length, 3);
  note(
    'Keyboard, 320px, 810px, history back, preview/cancel/edit/confirm, invalid response, late cancellation, synthetic visibilitychange, offline resumption and reload passed.',
  );
} catch (e) {
  failure = e;
} finally {
  await ui.finish(failure);
}
