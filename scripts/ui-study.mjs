// Local-only integration test. All inputs are synthetic. The only allowed remote-
// looking URL is a reserved test origin intercepted in the browser before routing.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { openUI } from './ui-kit.mjs';
const require = createRequire(import.meta.url);
const { prepare } = require('../apps/mobile/src/materials/tutor/protocol.ts');
const { lead, rule, other, example, hiddenNote } = require('../apps/mobile/test/study-fixture.ts');
const dir = 'artifacts/ai-tutor/';
const samples = dir + '示例资料/';
const endpoint = 'https://tutor.example.test/v1/chat/completions';
const marker = 'local-study-simulation-id';
const target = { provider: 'custom', label: '自定义兼容接口', endpoint, model: 'study-simulation' };
const focus = '甲每件用时 4 分钟，乙每件用时 6 分钟。流水线稳定后，两工位的用时应该相加吗？';
const attempt = '我把两个工位的用时加起来，得到十分钟。';
const revised = '稳定后，甲加工下一件的同时乙加工上一件。乙更慢，节拍是六分钟。';
const quote = '\n依据[2]：生产节拍由耗时最长的工位决定';
const explain =
  '节拍指相邻两件成品完成的间隔 [1]。两个工位可以同时工作 [2]。甲完成一件时，乙一定空着吗？\n依据[1]：相邻两件成品下线的时间间隔' +
  quote;
const outline =
  '先分清相邻成品的时间间隔 [1]，再找限制整条线的工位 [2]。供料不足时还适用吗？\n依据[1]：流水线稳定后' +
  quote;
const first =
  '相加可以描述第一件从头走到尾的加工时间。题目问的是稳定生产。乙在加工第一件时，甲能不能同时做第二件？ [2]' +
  quote;
const improved =
  '你区分了第一件的耗时和稳定后的节拍 [1]。如果乙提速到三分钟，现在由谁决定节拍？\n依据[1]：流水线稳定后';
const transfer =
  '供料充足，两个工位能同时加工不同工件。甲工位每件用时四分钟，乙提速至三分钟。稳定后每隔多久完成一件？请解释依据。';
const independent = '现在甲每件需要四分钟，比乙更慢，所以每隔四分钟完成一件。';
const checked =
  '你重新比较了两道工序，找到了变化后的限制工位 [2]。若只继续加快乙，为什么整体节拍不会变快？' + quote;
const hint = '先比较两道工序分别多久能做完一件。哪一道会让另一道等待？ [2]' + quote;
const examples = {
  lead,
  rule,
  focus,
  attempt,
  revised,
  explain,
  outline,
  first,
  improved,
  transfer,
  independent,
  checked,
  hint,
};
const results = [];
async function run(small) {
  const settings = small
    ? { width: 320, height: 720, scale: 1.3, dark: true }
    : { width: 390, height: 844 };
  const ui = await openUI('ai-tutor-reading-' + (small ? 'small' : 'mobile'), {
    ...settings,
    serviceWorker: false,
  });
  const { page, ctx, btn, click, id, tap, see } = ui;
  const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
  const sheet = id('send-sheet');
  const events = [],
    shots = [],
    posts = [],
    confirmations = [],
    unexpected = [];
  let response = '',
    slow = false,
    fail;
  const record = (step) => {
    events.push(step);
    ui.note(step);
  };
  page.setDefaultTimeout(13000);
  async function snap(name, center) {
    if (center)
      await center.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(380);
    assert.equal(await field('API 密钥').count(), 0);
    const issues = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          '[role=button],[role=checkbox],textarea,[data-testid="send-sheet"],[data-testid="study-result"]',
        ),
      )
        .filter(
          (el) =>
            el.checkVisibility() &&
            !el.closest('[aria-hidden=true]') &&
            el.getBoundingClientRect().width > 0,
        )
        .filter(
          (el) =>
            el.getBoundingClientRect().left < -1 || el.getBoundingClientRect().right > innerWidth + 1,
        )
        .map((el) => el.getAttribute('data-testid') || el.getAttribute('aria-label')),
    );
    assert.deepEqual(issues, [], name);
    const path = 'screens/study-' + (small ? 'small-' : '') + name + '.png';
    await page.screenshot({ path: dir + path });
    shots.push(path);
  }
  const localOnly = async () => {
    const state = await page.evaluate(() =>
      JSON.stringify([location.href, history.state, localStorage, sessionStorage]),
    );
    for (const text of Object.values(examples).concat([
      other,
      example,
      hiddenNote,
      marker,
      '生产节拍.pptx',
    ]))
      assert(!state.includes(text), 'A study field was persisted');
  };
  async function select(name, action = '选择本机文件') {
    const p = page.waitForEvent('filechooser');
    await click(action);
    const input = await p;
    if (action === '拍一张题目')
      assert.equal(await input.element().getAttribute('capture'), 'environment');
    await input.setFiles(typeof name === 'string' ? samples + name : name);
  }
  async function enter() {
    await click('跳过，直接进入');
    await tap('tab-Library');
    await click('练习室');
    await see('AI 辅导已关闭');
  }
  async function next() {
    await tap('study-next');
    await id('study-review').waitFor();
    await click('开始学习');
    await id('study-read').waitFor();
  }
  async function setup() {
    await click('请 AI 辅导');
    await click('自定义兼容接口');
    await field('HTTPS 接口地址').fill('https://tutor.example.test/v1');
    await field('模型名称').fill(target.model);
    await field('API 密钥').fill(marker);
    await click('仅本次会话开启');
    await btn('核对理解').waitFor();
  }
  async function checkLongNotes() {
    // Test a different discipline, file type and language without submitting it.
    const fields = [
      '口述史课上，三位受访者各自回忆旧车站首次开放的时间。',
      '第一位受访者当时在车站工作。第二位是乘客，第三位是在十年后听家人讲起。',
      '补充材料包括当日时刻表、乘客留下的票根和之后的回忆文章。',
      'The timetable refers to a trial service. The ticket shows the route but not the year.',
      '每个来源离事件有多近？它描述的是试运行、正式通车，还是第一次乘车？',
      '整理访谈时，请把原话、转述和推断分别标出来。',
    ].map((s, i) => ('第' + (i + 1) + '段。' + s.repeat(30)).slice(0, 596) + '此段结尾');
    const extra = '未勾选的附录，请勿发送。';
    const q = '三位受访者的陈述互相矛盾吗？请比较来源。'.repeat(110).slice(0, 1796) + '问题末行';
    const a = '我认为几个人所说的开放可能指不同的事件。'.repeat(50).slice(0, 796) + '作答末行';
    const before = posts.length;
    await click('导入课件或文档');
    await select({
      name: '访谈笔记.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from([...fields, extra].join('\n')),
    });
    await id('study-sections').waitFor();
    for (let i = 1; i <= 7; i++) await tap('study-block-' + i);
    await see('已选满 6 段');
    await tap('study-next');
    await see('3600 / 3600 字');
    await click('编辑选段 6');
    await field('选段 6 的文字').fill(fields[5] + '多');
    await see('选段合计超过 3600 字');
    assert(await id('study-next').isDisabled());
    await click('恢复原文');
    await click('完成编辑');
    await click('开始学习');
    await field('想弄懂的问题（选填）').fill(q);
    await field('我的理解').fill(a);
    await click('请 AI 辅导');
    await click('核对理解');
    await sheet.waitFor();
    for (const [i, txt] of fields.entries())
      assert.equal(await id('send-excerpt-' + (i + 1)).innerText(), txt);
    assert.equal(await id('send-question').innerText(), q);
    assert.equal(await id('send-answer').innerText(), a);
    const content = await sheet.innerText();
    for (const v of [extra, '访谈笔记.md', rule, lead, focus, attempt, revised, marker])
      assert(!content.includes(v));
    const readPosition = () =>
      id('send-review-scroll').evaluate((el) => ({
        top: el.scrollTop,
        height: el.clientHeight,
        all: el.scrollHeight,
      }));
    let last = await readPosition(),
      turns = 0;
    assert.equal(last.top, 0);
    while (last.top + last.height < last.all - 2 && turns < 160) {
      await click('下一屏');
      const pos = await readPosition();
      assert(pos.top > last.top && pos.top - last.top < last.height);
      last = pos;
      turns++;
    }
    assert(turns > 1 && last.top + last.height >= last.all - 2);
    await btn('回开头').waitFor();
    await snap('notes-end');
    await click('回开头');
    await btn('下一屏').waitFor();
    assert.equal((await readPosition()).top, 0);
    await click('取消发送');
    assert.equal(await field('我的理解').inputValue(), a);
    assert.equal(await field('想弄懂的问题（选填）').inputValue(), q);
    assert.equal(posts.length, before);
    await click('清空本次学习');
    const state = await page.evaluate(() =>
      JSON.stringify([location.href, history.state, localStorage, sessionStorage]),
    );
    assert(!fields.concat([q, a, extra]).some((x) => state.includes(x)));
    record(
      'Markdown 口述史笔记 · 第七段与超限编辑被拦截，连续翻页至末行，退回后取消，保留本稿，未提交',
    );
    return {
      paragraphs: fields.length,
      chars: fields.join('').length,
      question: q.length,
      answer: a.length,
      turns,
      cancelled: true,
      requests: posts.length - before,
    };
  }
  async function send(
    goal,
    output,
    { label = goal, answer = '', linked = false, photo, stop = false, hintStep } = {},
  ) {
    const before = posts.length,
      question = linked ? transfer : focus;
    const expected = prepare(target, {
      source: 'study',
      goal,
      excerpts: [lead, rule],
      topic: linked ? '原题' : '我的资料',
      answer,
      question,
      ...(hintStep ? { hintStep } : {}),
    });
    assert.equal(typeof expected, 'object');
    response = output;
    slow = stop;
    const invoke = linked
      ? id('scratch-practice').getByRole('button', { name: label, exact: true })
      : btn(label);
    await invoke.click();
    await sheet.waitFor();
    const text = await sheet.innerText();
    for (const value of [
      endpoint,
      target.model,
      goal,
      expected.instruction,
      '可能产生费用',
      question,
      '原文件',
    ])
      assert(text.includes(value), 'Missing field: ' + value);
    for (const [i, value] of [lead, rule].entries())
      assert.equal(await id('send-excerpt-' + (i + 1)).innerText(), value);
    assert.equal(await id('send-answer').innerText(), answer || '本次不发送作答');
    for (const item of [
      other,
      marker,
      hiddenNote,
      '生产节拍.pptx',
      '第 2 张幻灯片',
      '第一周',
      '课后任务',
      example,
      attempt,
      revised,
    ].filter((item) => item !== answer))
      assert(!text.includes(item), 'Private field shown in preview');
    if (photo) await snap(photo);
    assert.equal(posts.length, before);
    await click('确认发送一次');
    if (stop) {
      await btn('停止等待').waitFor();
      await click('停止等待');
      await see('已停止等待');
      await page.waitForTimeout(1000);
      assert(!(await id('study-read').innerText()).includes(output));
    } else {
      await sheet.waitFor({ state: 'hidden' });
      await see(output.split('\n')[0]);
    }
    assert.equal(posts.length, before + 1);
    assert.deepEqual(posts[before], {
      model: target.model,
      stream: false,
      max_tokens: 900,
      messages: [
        { role: 'system', content: expected.instruction },
        {
          role: 'user',
          content: JSON.stringify({
            选段: [
              { 编号: 1, 内容: lead },
              { 编号: 2, 内容: rule },
            ],
            问题: question,
            ...(answer ? { 作答: answer } : {}),
          }),
        },
      ],
    });
    confirmations.push({
      goal,
      question,
      answer,
      excerpts: [lead, rule],
      instruction: expected.instruction,
      previewMatched: true,
      outcome: stop ? '已停止等待' : output,
    });
    record(goal + ' · 两段预览与实际请求逐字一致' + (stop ? '，停等后迟到反馈未显示' : ''));
  }
  try {
    await ctx.route(/^https?:/, async (route) => {
      const req = route.request();
      if (req.url().startsWith(ui.url + '/') && req.method() === 'GET') return route.continue();
      if (req.url() !== endpoint) {
        unexpected.push('blocked');
        return route.abort();
      }
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization,cache-control,content-type',
        'Access-Control-Allow-Methods': 'POST,OPTIONS',
      };
      if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204, body: '' });
      if (req.method() !== 'POST' || !response) {
        unexpected.push('blocked');
        return route.abort();
      }
      posts.push(req.postDataJSON());
      const content = response;
      if (slow) await new Promise((done) => setTimeout(done, 740));
      return route
        .fulfill({
          headers,
          json: { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] },
        })
        .catch(() => {});
    });
    await enter();
    await snap('start');
    if (!small) {
      for (const name of ['生产节拍.docx', '生产节拍.txt', '生产节拍.pdf']) {
        await click('导入课件或文档');
        if (name.endsWith('.pdf')) {
          await click('指定 PDF 起始页');
          await field('PDF 起始页').fill('4');
          await select(name);
          await see('超出这份 PDF');
          await field('PDF 起始页').fill('2');
        }
        await select(name);
        await id('study-sections').waitFor();
        const body = await id('study-sections').innerText();
        if (name.endsWith('.pdf')) {
          assert(body.includes('第 2 页') && body.includes('决定生产节拍'));
          await snap('pdf');
        } else assert(body.includes(rule));
        await click('清空本次学习');
        record(name + ' · 正文可见');
      }
      await click('拍照或选图');
      await select('课堂作业.png', '拍一张题目');
      await id('study-sections').waitFor({ timeout: 45000 });
      await see('四分钟');
      await see('六分钟');
      await id('study-photo-preview').waitFor();
      await click('放大图片');
      await btn('还原图片').waitFor();
      await click('还原图片');
      await snap('image');
      await tap('study-block-2');
      await tap('study-next');
      await click('编辑选段 1');
      await field('选段 1 的文字').fill(example);
      await click('完成编辑');
      await see('已编辑');
      await click('直接练这道题');
      assert.equal(await field('题目').inputValue(), example);
      await click('开始练习');
      await field('我的作答').fill(attempt);
      await click('对照本次选段');
      await click('结束做题，回到资料');
      await click('清空本次学习');
      record('图片识别、校对、带题、回看资料均在本机完成');
      await click('拍照或选图');
      await select('课堂作业.png', '从相册选择');
      await click('有漏字？手动补录');
      await field('手动补录题目').fill('补录的等式 A = 3x + 2。');
      await click('加入本次选段');
      await next();
      assert.equal(await id('study-source-1').innerText(), '补录的等式 A = 3x + 2。');
      await click('稍后继续');
      await click('继续本次学习 · 1 段');
      await click('调整选段');
      assert.equal(await id('study-photo-preview').count(), 0);
      await click('清空本次学习');
      record('手动补录、放大图片、暂停后无原图');
      await click('从资料库选');
      await field('查找本机资料').fill('消元后');
      await click('选用消元后，怎样判断解的个数？');
      await see('消元不会改变');
      assert(!(await id('study-sections').innerText()).includes('有一个自由变量'));
      await click('清空本次学习');
      record('本机资料卡可用，未导入解析');
      await click('导入课件或文档');
      await select({
        name: '旧课件.ppt',
        mimeType: 'application/vnd.ms-powerpoint',
        buffer: Buffer.from('test'),
      });
      await see('旧版 PPT');
      await select({
        name: '损坏的文档.docx',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from('test'),
      });
      await see('无法读取文档正文');
      await page.getByRole('button', { name: '返回', exact: true }).last().click();
    }
    await click('粘贴笔记');
    await field('笔记或课本原文').fill([lead, rule, other].join('\n'));
    await click('选择段落');
    await id('study-sections').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await field('笔记或课本原文').inputValue(), [lead, rule, other].join('\n'));
    await click('选择段落');
    await tap('study-block-1');
    await next();
    await click('遮住原文回忆');
    await field('我的理解').fill(attempt);
    await click('看原文核对');
    await click('再写一次');
    assert.equal(await field('我的理解').inputValue(), '');
    await click('恢复上一稿');
    await click('稍后继续');
    await click('继续本次学习 · 1 段');
    assert.equal(await field('我的理解').inputValue(), attempt);
    await localOnly();
    await click('清空本次学习');
    record('回忆、对照、改写与暂停恢复，不写入存储');
    await click('导入课件或文档');
    await select('生产节拍.pptx');
    await see('第 1 张幻灯片');
    await tap('study-block-2');
    await click('下一页');
    await tap('study-block-4');
    await snap('select');
    await field('查找资料原文').fill('延伸阅读');
    await see('第 3 张幻灯片');
    await tap('study-next');
    await id('study-review').waitFor();
    await snap('review');
    await click('开始学习');
    await field('想弄懂的问题（选填）').fill(focus);
    await field('我的理解').fill('第一周的旧稿');
    assert.equal(posts.length, 0);
    await setup();
    await click('核对理解');
    await sheet.waitFor();
    assert((await sheet.innerText()).includes('第一周的旧稿'));
    await click('取消发送');
    await field('我的理解').fill(attempt);
    assert.equal(posts.length, 0);
    record('导入、设置、取消、改答均未发送，未选中的第三页未进入预览');
    await send('讲解选段', explain);
    await see('原文匹配');
    await snap('explain', id('study-result'));
    await click('对照选段上下文');
    assert((await id('study-context').innerText()).includes(rule));
    await click('收起选段上下文');
    await send('梳理重点', outline);
    await send('核对理解', first, { answer: attempt, photo: 'consent' });
    await snap('feedback', id('study-result'));
    await click('按反馈改写');
    assert.equal(await field('我的理解').inputValue(), '');
    await field('我的理解').fill(revised);
    await send('核对理解', improved, { answer: revised });
    await send('根据资料出题', '新题：' + transfer, {
      label: '附上我的理解，针对卡点出题',
      answer: revised,
    });
    await snap('transfer', id('study-result'));
    await click('独立做这道题');
    await id('scratch-practice').waitFor();
    assert.equal(await id('scratch-question').innerText(), transfer);
    assert.equal(await field('我的作答').inputValue(), '');
    const practice = id('scratch-practice');
    await practice.getByRole('button', { name: '请 AI 辅导', exact: true }).click();
    await send('带选段提示', hint, { linked: true, hintStep: '提示一步' });
    await field('我的作答').fill(independent);
    await send('带选段检查', checked, { linked: true, answer: independent });
    await snap('checked', id('own-feedback'));
    await click('结束做题，回到资料');
    assert.equal(await field('我的理解').inputValue(), revised);
    await send('讲解选段', '迟到的旧回复', { stop: true });
    await send('梳理重点', '这一句并没有出现在选段里。\n依据[1]：未给出的条件');
    await see('没有找到可核对的逐字引文');
    await localOnly();
    await click('调整选段');
    await click('编辑选段 2');
    await field('选段 2 的文字').fill('姓名：测试甲\n' + rule);
    await click('开始学习');
    await click('请 AI 辅导');
    await click('讲解选段');
    await see('请先删去选段');
    await click('清空本次学习');
    await localOnly();
    const longNotes = small ? await checkLongNotes() : undefined;
    assert.equal(posts.length, 9);
    await page.reload();
    await tap('tab-Library');
    await click('练习室');
    await see('AI 辅导已关闭');
    await click('粘贴笔记');
    assert.equal(await field('笔记或课本原文').inputValue(), '');
    await localOnly();
    assert.deepEqual(unexpected, []);
    record('敏感内容拦截、退出清空、刷新恢复默认关闭，未发外网');
    results.push({
      ...settings,
      events,
      confirmations,
      longNotes,
      shots,
      mockPosts: posts.length,
      external: 0,
      previewMatches: confirmations.length,
    });
  } catch (e) {
    fail = e;
  } finally {
    // No failure screenshots while a credential form exists.
    if (fail && (await field('API 密钥').count())) {
      await ui.close();
      throw Error('Setup failed');
    }
    await ui.finish(fail);
  }
}
assert(readFileSync(samples + '生产节拍.txt', 'utf8').includes(rule));
await run(false);
await run(true);
writeFileSync(dir + 'study.json', JSON.stringify({ examples, results }, null, 2) + '\n');
