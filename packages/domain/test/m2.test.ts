import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../../content/dut-campus.seed.json';
import { type Profile, type Seed, applicability, normalizeQuery, search, taskKey } from '../src';

const seed = raw as Seed;
const results = (query: string, version = seed) => search(version, query).map((s) => s.id);
const source = (id: string) => seed.sources.find((s) => s.id === id)!;

test('A02 · 8 个检索词的前三项可达；查分仅给正式入口，论文软件同时给培训和引用练习', () => {
  const expected = {
    线代: ['linear'],
    计网: ['net'],
    大物: ['physics'],
    保研: ['recommend', 'faculty', 'recommend23'],
    论文软件: ['papers', 'noteexpress', 'writing'],
    MATLAB: ['software', 'software-use'],
    美赛: ['mcm27'],
    查分: ['idut', 'portal'],
  };
  for (const [query, ids] of Object.entries(expected)) {
    const matches = results(query).slice(0, 3);
    for (const id of ids) assert.ok(matches.includes(id), `${query} 首三条 ${matches} 应含 ${id}`);
  }
  for (const hit of search(seed, '查分')) {
    assert.equal(hit.type, 'source');
    assert.equal(source(hit.id).kind, 'official');
  }
});

test('A02 · 中文子串、半/全角、大小写、空格与指南步骤；空白和无结果不返回任意推荐', () => {
  assert.equal(normalizeQuery(' ＭaＴ L a Ｂ　'), 'matlab');
  assert.deepEqual(results('　ｍ ａｔＬＡｂ '), results('MATLAB'));
  assert.equal(results('ｏＳ')[0], 'os');
  assert.equal(results('大 物 Ａ １')[0], 'physics');
  assert.ok(results('一条引用').includes('papers'));
  assert.ok(results('先画受力图').includes('physics'));
  assert.deepEqual(results(' \n\t '), []);
  assert.deepEqual(results('未收录的课程 123ZZZ'), []);
  for (const guide of seed.guides) {
    assert.ok(results(guide.title).includes(guide.id));
    for (const step of guide.steps) {
      assert.ok(results(step.task).includes(guide.id));
      assert.ok(results(step.hint).includes(guide.id));
    }
  }
});

test('A02、A13 · 精确课程和别名优先于正文，同名课程 ID 保留，目录名与版本不合并', () => {
  for (const course of seed.courses) {
    for (const term of [course.title, ...course.aliases]) {
      assert.equal(results(term)[0], course.id);
    }
  }
  const linear = seed.courses.find((c) => c.id === 'linear')!;
  assert.equal(results('线性代数 Ａ')[0], linear.id);
  assert.deepEqual(linear.sourceFolders, [
    { sourceId: 'libdlut', folder: '线性代数A' },
    { sourceId: 'ssdut', folder: '线性代数' },
  ]);
  const otherClass = { ...linear, id: 'other-class', aliases: ['另一个同名示例'] };
  const version = { ...seed, courses: [...seed.courses, otherClass] };
  assert.deepEqual(results('线性代数', version).slice(0, 2), ['linear', 'other-class']);
  assert.equal(results('另一个同名示例', version)[0], 'other-class');
  assert.equal(results('线代', version).includes(otherClass.id), false);
});

test('A06 · 本院推荐文件与目标院校接收分开，明确的年级不符优先于历史或信息不足', () => {
  const profile: Profile = { campus: 'unknown', faculty: null, cohort: 2024 };
  const today = '2026-12-27';
  assert.ok(results('本院推荐').includes('recommend23'));
  assert.ok(results('目标院校接收').includes('receive27'));
  assert.deepEqual(results('入学年级2023'), ['recommend23']);
  assert.deepEqual(results('招生年度2027'), ['exam27', 'receive27']);
  assert.deepEqual(results('赛事年份2027'), ['mcm27']);
  const recommendation = source('recommend23');
  const mismatch = applicability(recommendation, profile, today);
  assert.equal(mismatch.code, 'cohort');
  assert.equal(mismatch.eligible, false);
  assert.match(mismatch.label, /年级不符.*2023.*历史示例/);
  assert.equal(
    applicability(recommendation, { ...profile, cohort: 2023, faculty: 'other' }, today).code,
    'faculty',
  );
  assert.equal(
    applicability(recommendation, { ...profile, cohort: 2023, faculty: 'future-ai' }, today).code,
    'history',
  );
  assert.equal(applicability(source('receive27'), profile, today).code, 'history');
  assert.equal(applicability(source('exam27'), profile, today).code, 'unknown');
  const guide = seed.guides.find((g) => g.id === 'recommend')!;
  assert.deepEqual(
    guide.steps.slice(0, 2).map((step) => step.sourceIds),
    [
      ['faculty', 'recommend23'],
      ['graduate', 'receive27'],
    ],
  );
});

test('A13 · 4 门课、7 条指南和全部 21 步均有可解析出处及独立行动标识', () => {
  assert.deepEqual(seed.courses.map((c) => c.id).sort(), ['linear', 'net', 'os', 'physics']);
  assert.deepEqual(seed.guides.map((g) => g.id).sort(), [
    'contest',
    'exam',
    'papers',
    'recommend',
    'software-use',
    'start',
    'study',
  ]);
  for (const course of seed.courses) {
    assert.ok(course.exercise.length > 0);
    for (const item of course.sourceFolders) {
      assert.equal(source(item.sourceId).kind, 'community');
      assert.ok(item.folder && !item.folder.includes('/'));
    }
  }
  const keys = new Set<string>();
  for (const guide of seed.guides) {
    for (const step of guide.steps) {
      assert.ok(step.sourceIds.length > 0);
      for (const id of step.sourceIds) assert.ok(source(id));
      keys.add(taskKey(guide.id, step.id));
    }
  }
  assert.equal(keys.size, 21);
});
