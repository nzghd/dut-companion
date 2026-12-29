import test from 'node:test';
import assert from 'node:assert/strict';
import { bank, letters } from '../src/materials/mock/calculus';
import { begin, choose, tick, finish, result, clockLabel } from '../src/materials/mock/session';
import { mockCourses } from '../src/materials/mock/courses';
const offerMock = (...filters: Parameters<typeof mockCourses>) =>
  mockCourses(...filters).includes('calculus');

test('限时练习遵守学科、来源与收藏条件，单独检索时也能发现', () => {
  for (const q of [
    '高数',
    '高数真题',
    '高等数学（上）期末',
    '高数 期末复习',
    '高数模拟卷',
    '高数历年期末试卷',
    '模拟考试',
    '高数上期末真题及答案',
  ])
    assert.ok(offerMock({ query: q }), q);
  assert.ok(offerMock({ subject: 'calculus', query: '往年试卷' }));
  assert.ok(offerMock({}, true));
  for (const q of ['高数下', '高数实验报告', '线代期末', '期末试卷', '高数和线代'])
    assert.equal(offerMock({ query: q }), false, q);
  for (const excluded of [
    { subject: 'linear' },
    { savedOnly: true },
    { softwareOnly: true },
    { category: '笔记' },
    { channel: '校方' },
  ] as const)
    assert.equal(offerMock({ query: '高数真题', ...excluded }), false);
  assert.equal(offerMock({ savedOnly: true }, true), false);
});

test('两组原创题都有唯一正确选项，独立核对题值', () => {
  const integral = (f: (x: number) => number, upper = 1) => {
    let sum = 0;
    const step = upper / 10000;
    for (let i = 0; i < 10000; i++) sum += f((i + 0.5) * step) * step;
    return sum;
  };
  const derivative = (f: (x: number) => number, x: number) => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;
  const a = [
    6 / (2 * 4),
    Math.sin(3e-5) / 2e-5,
    derivative((x) => Math.log(1 + x * x), 1),
    -(2 + 2) / (1 + 4),
    Math.min(0, 1 - 3, 27 - 9),
    3 + 0.12 / 6,
    (Math.expm1(1e-5) - 1e-5) / 1e-10,
    integral((x) => (2 * x) / (1 + x * x)),
    derivative((x) => x * x + x ** 6 / 3, 2),
    integral((x) => x - x * x),
  ];
  const b = [
    -4 / (2 * 5),
    (1 - Math.cos(2e-4)) / 1e-8,
    derivative((x) => Math.exp(3 * x * x - 3), -1),
    -2 / (1 + 4),
    Math.max(-27 + 36, -8 + 24, 0),
    1 - 0.03,
    (Math.sin(0.001) - 0.001) / 1e-9,
    integral((x) => x * (1 + x * x) ** 2),
    derivative((x) => (1 - x ** 8) / 4, 2),
    integral((x) => 2 * x - x * x, 2),
  ];
  function value(text: string) {
    if (text === 'ln 2') return Math.log(2);
    if (text === '2 ln 2') return 2 * Math.log(2);
    const [top, bottom = 1] = text.replace(/−/g, '-').split('/').map(Number);
    return top / bottom;
  }
  assert.equal(bank.length, 10);
  bank.forEach((pair, i) => {
    assert.notEqual(pair.a.prompt, pair.b.prompt);
    for (const form of ['a', 'b'] as const) {
      const q = pair[form],
        correct = (form === 'a' ? a : b)[i];
      const matches = q.options.flatMap((choice, j) =>
        Math.abs(value(choice) - correct) < 0.00001 ? [letters[j]] : [],
      );
      assert.deepEqual(matches, [q.answer], q.prompt);
      assert.ok(q.why.length > 14);
    }
  });
});

test('在绝对截止时刻锁卷，跳题、改答和换练按原题编号计分', () => {
  const start = 100;
  const paper = begin(start);
  assert.equal(clockLabel(paper.deadline - start), '20:00');
  assert.equal(clockLabel(1001), '00:02');
  assert.equal(clockLabel(-20), '00:00');
  const first = choose(paper, 0, start + 1);
  const second = choose(first, 1, start + 2);
  assert.equal(first.answers[0], 0);
  assert.equal(second.answers[0], 1);
  assert.equal(choose(second, -1, start + 2), second);
  const locked = choose({ ...second, position: 1 }, 3, paper.deadline);
  assert.equal(locked.answers[1], undefined);
  assert.equal(locked.finished, paper.deadline);
  assert.equal(choose(locked, 3, paper.deadline - 100), locked);
  assert.equal(tick(second, paper.deadline + 90000).finished, paper.deadline);
  assert.equal(result(locked).score, 10);
  const redo = begin(paper.deadline + 50, locked);
  assert.equal(redo.form, 'b');
  assert.deepEqual(redo.ids, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(redo.answers, {});
  assert.equal(clockLabel(redo.deadline - redo.started), '18:00');
  const solved = redo.ids.reduce(
    (p, id, position) =>
      choose({ ...p, position }, letters.indexOf(bank[id].b.answer), redo.started + position),
    redo,
  );
  const done = finish(solved, redo.started + 30);
  assert.equal(finish(done, redo.deadline), done);
  assert.equal(result(done).score, 100);
  assert.deepEqual(result(done).missed, []);
  assert.equal(begin(redo.deadline, done).ids.length, 10);
});
