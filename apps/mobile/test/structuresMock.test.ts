import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchMaterials } from '../src/materials/catalog';
import { letters } from '../src/materials/mock/calculus';
import { structures } from '../src/materials/mock/structures';
import { mockCourses } from '../src/materials/mock/courses';
import { begin, choose, result, finish } from '../src/materials/mock/session';

test('数据结构的原创建议保留课程检索与来源限制，不用算法课件充当试卷', () => {
  for (const query of [
    '数据结构',
    '数据结构与算法',
    '软院数据结构往年卷',
    '软件学院的数据结构期末试卷',
    '数据结构真题',
    '数据结构限时练习',
  ]) {
    assert.deepEqual(mockCourses({ query }), ['structures'], query);
  }
  const { items, hint } = searchMaterials({ query: '软院数据结构往年卷' });
  assert.match(hint!, /暂未收录这门课的历年真题/);
  assert.ok(items.some((i) => i.title.includes('二分')));
  assert.ok(items.some((i) => i.title.includes('数据结构与算法')));
  assert.ok(items.every((i) => i.channel === '开放' || i.channel === '原创'));
  assert.deepEqual(mockCourses({}, true), ['calculus', 'structures']);
  assert.deepEqual(mockCourses({ query: '软件工程' }), []);
  assert.deepEqual(mockCourses({ query: '模拟卷', subject: 'algo' }), ['structures']);
  for (const where of [
    { softwareOnly: true },
    { savedOnly: true },
    { channel: '社区' },
    { subject: 'calculus' },
    { category: '笔记' },
  ] as const)
    assert.deepEqual(mockCourses({ query: '数据结构', ...where }), []);
});

test('独立计算栈、队列和图的结果，逐题核对两套数据结构答案', () => {
  function pop(commands: number[]) {
    const stack: number[] = [];
    let last;
    for (const n of commands)
      if (n) stack.push(n);
      else last = stack.pop();
    return String(last);
  }
  function bfs(edges: string[]) {
    const queue = ['A'];
    for (const node of queue) {
      for (const next of edges
        .filter((e) => e.includes(node))
        .map((e) => e.replace(node, ''))
        .sort()) {
        if (!queue.includes(next)) queue.push(next);
      }
    }
    return queue;
  }
  const expected = {
    a: [
      pop([2, 5, 0, 7, 4, 0, 0]),
      String((2 - 6 + 8) % 8),
      'A B D',
      'D E B C A',
      '[1, 5, 2, 9, 8, 4]',
      bfs(['AB', 'AC', 'BE', 'CD']).join(' '),
      String(Math.min(5 + 2, 2 + 1 + 2, 2 + 6)),
      '[2, 4, 5, 1]',
      '2',
      String(18 / 2),
    ],
    b: [
      pop([3, 1, 0, 6, 0, 0]),
      String(8 - ((3 - 7 + 9) % 9)),
      'A C B D',
      'A B C D E',
      '[2, 3, 5, 7, 8]',
      bfs(['AB', 'AD', 'BC', 'BE', 'DE', 'CF'])[3],
      String(Math.min(4 + 4, 1 + 8, 1 + 2 + 4)),
      String([1, 4, 6, 9].filter((v) => v > 3).length),
      String([2, 3, 3, 3, 5, 8].findIndex((v) => v > 3)),
      String(2 + 1 + 3 + 0 + 2),
    ],
  };
  assert.equal(structures.length, 10);
  assert.equal(new Set(structures.flatMap((p) => [p.a.prompt, p.b.prompt])).size, 20);
  for (const form of ['a', 'b'] as const)
    for (const [i, pair] of structures.entries()) {
      const q = pair[form];
      assert.equal(new Set(q.options).size, 4);
      assert.equal(q.options[letters.indexOf(q.answer)], expected[form][i], q.prompt);
      assert.ok(q.why.length > 16);
    }
});

test('错题换练保持同一课程，不借用另一科的答案', () => {
  const a = choose(begin(1000, undefined, 'structures'), 3, 2000);
  const b = choose(begin(1000, undefined, 'calculus'), 3, 2000);
  assert.equal(result(a).correct, 1);
  assert.equal(result(b).correct, 0);
  const redo = begin(4000, finish(a, 3000));
  assert.equal(redo.course, 'structures');
  assert.deepEqual(redo.ids, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(redo.form, 'b');
  assert.equal(result(choose(redo, 2, 4050)).correct, 1);
});
