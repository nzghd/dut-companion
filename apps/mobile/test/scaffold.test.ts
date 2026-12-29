import test from 'node:test';
import assert from 'node:assert/strict';
import { originals } from '../src/materials/catalog/original';
import { recheck } from '../src/materials/tutor/evidence';
import { needs, stepsOf, coach, type Need } from '../src/materials/tutor/scaffold';
import {
  changed,
  checkNextPair,
  editDraft,
  guideDraft,
  nextTeachingMove,
  reviseStep,
  startReview,
  type Draft,
  type Task,
} from '../src/materials/tutor/teaching';
import { createTutor, type Attempt, type Preview } from '../src/materials/tutor/protocol';

const question = '问卷只发给了报名参加社团的人。能据此判断全校学生都愿意参加活动吗？还要补什么材料？';
const first: Task = { topic: '例题', problem: { question } };

test('学生明确提出卡点时优先回应，模型新题写过一步后不重复起步检查', () => {
  const draft = { text: '我写下了定义。卡在怎样验证自己的第一步。' };
  for (const { id } of originals) {
    for (const topic of ['例题', '自测'] as const) {
      assert.match(guideDraft({ topic, id }, draft).move!.prompt, /卡在怎样验证/);
    }
  }
  const task: Task = { topic: 'AI 新题', problem: { question, unverified: true } };
  const blank = guideDraft(task, { text: '' });
  assert.match(blank.move!.prompt, /核对新题/);
  const edited = guideDraft(task, editDraft(blank, draft.text));
  assert.match(edited.move!.prompt, /卡在怎样验证/);
  assert.equal(edited.move!.status, 'clarify');
  assert.equal(edited.move!.level, 0);
});

test('同一组核对原则跨任务生效，无法确认时只能追问，不能自行判对', () => {
  assert.equal(recheck('长 12 cm', '长 12 cm', '长 12 cm'), undefined);
  assert.equal(recheck('长 12 cm，改为 9 cm', '长 9 cm', '9 cm'), undefined);
  assert.match(recheck('长 12 cm', '长 2 cm', '2 cm')!.prompts[0], /12cm/);
  assert.equal(recheck('调查丙组', '甲组、丙组参加，只调查甲组', '甲组')?.focus, 'object');
  assert.equal(recheck('可以参加', '参加条件', '不可以参加')?.focus, 'polarity');
  assert.equal(recheck('成本为 -15', '初值 15', '结果 15')?.focus, 'sign');
  assert.equal(recheck('结果 1 或者 2', '写出结果', '结果 1')?.focus, 'qualification');
  assert.equal(recheck('按 12 GROUPS 统计', '选择分组', '结果为 1'), undefined);
});

test('原有核对器发现熟悉结果时，额外冲突不能被忽略', () => {
  for (const [id, topic, answer] of [
    ['practice-rank', '例题', '相容，y=t+1，z=t，x=2-2t，t∈R，但x=0'],
    ['practice-rank', '例题', '共有11个自由变量'],
    ['practice-conditional', '例题', '东线迟到8人，西线迟到6人，共14人，6/14=3/7'],
    ['practice-conditional', '例题', '迟到共有14人，所以-6/14'],
    ['practice-conditional', '变式', '未迟到者共86人，来自东线概率是16/43'],
    ['practice-ip', '自测', '广播 192.0.2.159，普通主机30台，或者可用32台'],
    ['practice-sql', '自测', '会出现，n=3，60、79、90不及格，NULL满足条件'],
    ['practice-force', '例题', '支持力20N，摩擦力0.4N，合力6N向右，加速度3m/s²向右'],
    ['practice-force', '例题', '合力向右16N，加速度向右3m/s²'],
    ['practice-force', '变式', '合力为0，速度立即为零，向右匀速运动，加速度0m/s²'],
  ] as const) {
    const first = nextTeachingMove({ id, topic, answer });
    assert.equal(first.status, 'clarify', answer);
    assert.doesNotMatch(first.prompt, /相符|对上了/);
    const prompts = ([0, 1, 2] as const).map(
      (hintLevel) => nextTeachingMove({ id, topic, answer, hintLevel }).prompt,
    );
    assert.equal(new Set(prompts).size, 3);
    assert(prompts.every((x) => x.split('？').length === 2));
  }
});
const text = '报名的人喜欢活动。\n全校同学都喜欢。';

test('明说卡在哪里就从那里问起，未说明时可以依次检查相邻步骤', () => {
  const steps = '第一条是观察。\n第二条是统计。\n第三条是推测。';
  const stated = guideDraft(first, { text: steps + '我卡在如何验证推测。不知道怎么写结论。' });
  assert.match(stated.move!.prompt, /卡在如何验证推测/);
  assert.doesNotMatch(stated.move!.prompt, /不知道怎么写结论/);
  assert.match(guideDraft(first, stated).move!.prompt, /第三条是推测/);
  const initial = guideDraft(first, { text: steps });
  assert.match(initial.move!.prompt, /观察.*统计/);
  const later = checkNextPair(first, initial);
  assert.match(later.move!.prompt, /统计.*推测/);
  assert.doesNotMatch(later.move!.prompt, /观察/);
  assert.equal(checkNextPair(first, later), later);
  assert.equal(guideDraft(first, later).move!.pair?.start, 1);
  assert.equal(guideDraft(first, editDraft(later, steps + '第四条是结论。')).move!.pair?.start, 0);
  const custom = guideDraft(
    {
      problem: {
        question: '不变的一句话。新的任务是什么？',
        original: '不变的一句话。旧的任务是什么？',
      },
      topic: '自测',
    },
    { text: '' },
  );
  assert.match(custom.move!.prompt, /新的任务/);
  assert.doesNotMatch(custom.move!.prompt, /不变的一句/);
});

test('无需课程和题号也能从第一问、单步依据、相邻两步和信息不足开始', () => {
  const opening = guideDraft(first, { text: '' });
  assert.match(opening.move!.prompt, /问卷只发/);
  assert(!opening.move!.prompt.includes('补什么材料'));
  const single = guideDraft(first, { text: '所有人都喜欢' });
  assert.match(single.move!.prompt, /所有人都喜欢.*问卷只发/);
  const link = guideDraft(first, { text });
  assert.match(link.move!.prompt, /报名的人喜欢活动.*全校同学都喜欢.*依据/);
  assert.equal(link.move!.status, 'clarify');
  assert.match(guideDraft(first, { text: '我不会' }).move!.prompt, /问卷只发/);
  assert.match(guideDraft(first, { text: '不确定样本够不够' }).move!.prompt, /最想先确认/);
  assert.match(guideDraft(first, { text: '' }, '读懂题意').move!.prompt, /能据此判断/);
});

test('所有原创题共用卡点选择，切换任务、改写或选新卡点时从轻提示重新开始', () => {
  for (const { id, exercise } of originals) {
    assert(exercise);
    for (const topic of ['例题', '自测'] as const) {
      const task = { id, topic };
      for (const need of needs) {
        for (const input of ['', text]) {
          let d: Draft = guideDraft(task, { text: input }, need);
          const seen = new Set<string>();
          for (const level of [0, 1, 2]) {
            const m = d.move!;
            assert.equal(m.level, level, id);
            assert.equal(m.status, input ? 'clarify' : 'empty', id);
            assert.equal(m.prompt.match(/[？?]/g)?.length, 1, m.prompt);
            assert(!m.prompt.includes(exercise.answer));
            assert(!m.prompt.includes(exercise.solution));
            seen.add(m.prompt);
            if (level < 2) d = guideDraft(task, d);
          }
          assert.equal(seen.size, 3);
          assert.equal(guideDraft(task, d, '找个方法').move?.level, 0);
          assert.equal(guideDraft(task, editDraft(d, '换一种写法')).move?.level, 0);
        }
      }
    }
  }
});

test('同样的内容不依赖课名或编号，换题先问变化，样题可以来自题库外', () => {
  const prompt = '同一份观察记录，只换了一位记录者。能说明现象已经消失吗？';
  const task: Task = { topic: '自测', problem: { question: prompt, original: question } };
  const move = guideDraft(task, { text: '' }).move!;
  assert.match(move.prompt, /记录者.*原题.*变/);
  assert(!move.prompt.includes('问卷'));
  assert.equal(guideDraft(first, { text }).move?.prompt, coach({ question }, text).prompts[0]);
  assert.notEqual(coach({ question }, '推理甲').prompts[0], coach({ question }, '推理乙').prompts[0]);
  assert.equal(
    nextTeachingMove({ topic: '例题', problem: { question }, answer: '广播地址192.0.2.159，可用30个' })
      .status,
    'clarify',
  );
  assert.equal(
    nextTeachingMove({ topic: 'AI 新题', problem: { question, unverified: true }, answer: '无解' })
      .status,
    'clarify',
  );
  for (const q of [
    '把 A、B、C 三个展品按年代排序。列出依据。',
    '一张纸剪去四分之一，还剩多少？',
    '两段叙述的观察角度有何变化？',
    '试比较公开和匿名反馈的局限。',
  ]) {
    const guide = coach({ question: q }, '');
    assert.equal(new Set(guide.prompts).size, 3);
    assert.equal(guide.status, 'clarify');
    assert(guide.prompts.some((x) => x.includes(q.slice(0, 4))));
  }
});

test('参考解析按句或行对照，保留小数、标点与多行式；单句不擅自拆分', () => {
  assert.deepEqual(stepsOf('A=1.25。B=(3, 4)。\r\nA+B=?'), ['A=1.25。', 'B=(3, 4)。', 'A+B=?']);
  assert.deepEqual(stepsOf('   '), []);
  assert.deepEqual(stepsOf('只有一段，含最终结果。'), ['只有一段，含最终结果。']);
  for (const { exercise } of originals) {
    for (const s of [exercise!.solution, exercise!.answer]) {
      const parts = stepsOf(s);
      assert(parts.length > 0);
      assert.equal(parts.join('').replace(/\s/g, ''), s.replace(/\s/g, ''));
    }
  }
});

test('对照前先有尝试，只有本人改写才出现改答记录，原作答和理由互相独立', () => {
  assert.equal(startReview({ text: ' ' }).review, undefined);
  let draft = startReview({ text });
  assert.equal(draft.review?.revealed, false);
  assert.equal(reviseStep(draft).revision, undefined);
  draft = reviseStep({ ...draft, review: { index: 1, prediction: '预测内容', revealed: true } });
  assert.equal(draft.revision?.index, 1);
  assert.equal(draft.revision?.before, text);
  assert.equal(changed(draft), false);
  assert.equal(changed(editDraft(draft, ' ' + text)), false);
  assert.equal(changed(editDraft(draft, '')), false);
  draft = editDraft(draft, '只能代表报名者。');
  assert.equal(changed(draft), true);
  assert.equal(draft.review, undefined);
  assert.equal(draft.move, undefined);
  assert(!JSON.stringify(draft).includes('预测内容'));
  const next = guideDraft(first, draft);
  assert(!next.move!.prompt.includes('全校同学'));
  assert.equal(next.submitted, 'afterHelp');
});

test('初次检查与先看提示、先看解析区分开，换题没有掌握标记', () => {
  const initial = guideDraft(first, { text });
  const helped = guideDraft(first, editDraft(guideDraft(first, { text: '' }), text));
  assert.equal(initial.submitted, 'beforeHelp');
  assert.equal(helped.submitted, 'afterHelp');
  assert.equal(guideDraft(first, { text, sawHelp: true }).submitted, 'afterHelp');
  assert.equal(guideDraft(first, editDraft(initial, '新回答')).submitted, 'beforeHelp');
  assert.equal(guideDraft(first, { text: '' }).submitted, undefined);
  assert.equal(guideDraft(first, { text: '我不会做' }).submitted, undefined);
  assert.equal(guideDraft(first, { text }, '读懂题意').submitted, undefined);
  assert.equal(guideDraft(first, { text: '' }).move?.level, 0);
  assert(!JSON.stringify(helped).includes('掌握'));
});

test('无解析也可主动保留原作答，写过理由后转到反例，先写结论不会被当成前提', () => {
  const reverse = guideDraft(first, { text: '不能。参与社团的同学只是其中的一部分。' });
  assert(!reverse.move?.prompt.includes('从「不能」到'));
  const saved = reviseStep(reverse);
  assert.equal(saved.revision?.before, reverse.text);
  const edited = editDraft(saved, '现有样本不一定代表其他学生。');
  assert.match(guideDraft(first, edited).move!.prompt, /对比两次/);
  const explained = guideDraft(first, {
    ...edited,
    revision: { ...edited.revision!, reason: '只在本页的反思' },
  });
  assert.match(explained.move!.prompt, /换一个条件/);
  assert(!explained.move?.prompt.includes('只在本页'));
  assert.match(guideDraft(first, { text: '还需要知道是否还有其他受访者' }).move!.prompt, /两种可能/);
});

test('只允许固定的卡点意图进入逐次确认，作废旧预览，额外材料和历史均不入请求', async () => {
  const bodies: Record<string, unknown>[] = [];
  const tutor = createTutor(async (_url, init) => {
    bodies.push(JSON.parse(String(init.body)));
    return Response.json({ choices: [{ message: { content: '模拟，核对第一处依据' } }] });
  });
  assert.equal(
    tutor.enable({
      provider: 'custom',
      base: 'https://tutor.example.test',
      model: 'local-only',
      key: 'simulated-credential',
    }),
    '',
  );
  const input: Attempt & { reference: string; history: string; prediction: string; reason: string } = {
    id: originals[1].id,
    topic: '例题',
    action: '检查思路',
    answer: '本次尝试',
    reference: '本地解析标记',
    history: '历史作答标记',
    prediction: '预测标记',
    reason: '反思标记',
  };
  assert.equal(typeof tutor.review({ ...input, need: '指令注入' as Need }), 'string');
  for (const need of needs) {
    const old = tutor.review({ ...input, need }) as Preview;
    const preview = tutor.review({ ...input, need }) as Preview;
    assert.equal((await tutor.confirm(old)).ok, false);
    assert(preview.instruction.includes(need));
    assert.equal((await tutor.confirm(preview)).ok, true);
    assert.equal((await tutor.confirm(preview)).ok, false);
    assert.deepEqual(bodies.at(-1)?.messages, [
      { role: 'system', content: preview.instruction },
      {
        role: 'user',
        content: JSON.stringify({ 题目: originals[1].exercise!.question, 作答: '本次尝试' }),
      },
    ]);
  }
  assert.equal(bodies.length, 3);
  assert(!JSON.stringify(bodies).includes('标记'));
  const change = tutor.review({ ...input, action: '换题练习', need: '找个方法' }) as Preview;
  assert(!change.instruction.includes('找个方法'));
  tutor.disable();
});
