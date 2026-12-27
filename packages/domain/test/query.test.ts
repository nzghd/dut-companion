import assert from 'node:assert/strict';
import test from 'node:test';
import raw from '../../content/dut-campus.seed.json';
import { highlightRanges, search, type Seed } from '../src';
import { abbreviates, scorePieces, splitQuery } from '../src/terms';
import { truncate } from '../src/mark';

const seed = raw as Seed;
const ids = (q: string) => search(seed, q).map((h) => h.id);

test('本地搜索 · 中英文交界分词、NFKC 及完整单词跨字段', () => {
  assert.deepEqual(splitQuery(' ＯＳ进程　MCM报名  2027年 '), [
    'os',
    '进程',
    'mcm',
    '报名',
    '2027',
    '年',
  ]);
  assert.equal(ids('ＯＳ进程')[0], 'os');
  assert.equal(ids('MCM报名')[0], 'mcm27');
  assert.ok(ids('MATLAB校园网').slice(0, 3).includes('software'));
  assert.deepEqual(ids('i大工查分'), ['idut']);
  assert.equal(ids('线代消元法')[0], 'linear');
  assert.equal(ids('计网域名解析')[0], 'net');
  assert.equal(ids('域名解析计网')[0], 'net');
  assert.equal(ids('美赛盘锦')[0], 'mcm27');
  assert.ok(ids('保研年级').includes('recommend23'));
  assert.equal(ids('OS无关词汇').length, 0);
});

test('本地搜索 · 首字有序简称、显式别名和课程隔离', () => {
  assert.ok(abbreviates('计算网', '计算机网络'));
  assert.ok(!abbreviates('电网', '计算机网络'));
  assert.ok(!abbreviates('机计', '计算机网络'));
  assert.ok(!abbreviates('计', '计算机网络'));
  assert.equal(search(seed, '操系')[0].reason, '简称 · 操系');
  assert.equal(search(seed, '计网')[0].reason, '别名 · 计网');
  assert.equal(search(seed, '计算机网络')[0].reason, undefined);
  const different = { ...seed.courses[0], id: 'other', aliases: ['不同版本'] };
  const theoretical = { ...different, id: 'theory', title: '马克思主义基本原理' };
  const expanded = { ...seed, courses: [...seed.courses, different, theoretical] };
  assert.equal(search(expanded, '马原')[0].id, 'theory');
  assert.ok(!search(expanded, '线代').some((h) => h.id === 'other'));
  assert.equal(search(expanded, '不同版本')[0].id, 'other');
});

test('本地搜索 · 选择最强的完整覆盖，拒绝单字残片和无锚点的正文拼接', () => {
  const weights = new Map([
    ['招生', 10],
    ['年度推免', 10],
    ['招生年度', 90],
    ['推免', 80],
  ]);
  assert.deepEqual(
    scorePieces('招生年度推免', (w) => weights.get(w) ?? 0),
    ['招生年度', '推免'],
  );
  assert.equal(
    scorePieces('招生年', () => 90),
    null,
  );
  assert.deepEqual(ids('线代原'), []);
  assert.deepEqual(ids('力学量纲'), []);
  assert.deepEqual(ids('课'.repeat(161)), []);
  assert.deepEqual(highlightRanges('大学物理', '课'.repeat(161)), []);
  assert.deepEqual(highlightRanges('空白', ' 　 '), []);
});

test('本地搜索 · UTF-16 高亮区间覆盖全角、合字、组合字符、词片、简称和重叠命中', () => {
  assert.deepEqual(highlightRanges('计算机网络', '计网'), [
    [0, 1],
    [3, 4],
  ]);
  assert.deepEqual(highlightRanges('计算机网络', '计算网'), [
    [0, 2],
    [3, 4],
  ]);
  assert.deepEqual(highlightRanges('线性代数', '线代消元法'), [
    [0, 1],
    [2, 3],
  ]);
  assert.deepEqual(highlightRanges('📖Ａﬁｅ\u0301课程', 'AFIÉ'), [[2, 6]]);
  assert.deepEqual(highlightRanges('ＭＣＭ大工', 'mcm大工'), [[0, 5]]);
  assert.deepEqual(highlightRanges('美赛和报名', '美赛报名'), [
    [0, 2],
    [3, 5],
  ]);
  assert.deepEqual(highlightRanges('竞赛专栏', '比赛'), [[0, 2]]);
  assert.deepEqual(highlightRanges('aaa / aaa', 'aa'), [
    [0, 3],
    [6, 9],
  ]);
  assert.deepEqual(highlightRanges('数学建模', '不相干'), []);
  assert.deepEqual(highlightRanges('📖学习', '📖'), [[0, 2]]);
});

test('本地搜索 · 摘录移动到正文命中处，不切开前后代理对，标题与索引原样保留', () => {
  const source = {
    ...seed.sources[0],
    id: 'excerpt',
    title: '需要展开查看的说明',
    note: '甲'.repeat(40) + '📖' + '乙'.repeat(8) + '校对引用' + '丙'.repeat(60),
  };
  const version = { ...seed, sources: [source] };
  const hit = search(version, '校对引用')[0];
  assert.equal(hit.title, source.title);
  assert.ok(hit.reason?.startsWith('…📖'));
  assert.ok(hit.reason?.includes('校对引用'));
  assert.ok(hit.reason!.length <= 56);
  assert.equal(truncate('一📖三', 2), '一…');
  assert.equal(source.note.length, 114);
  assert.equal(search(version, '校对引用')[0].reason, hit.reason);
});
