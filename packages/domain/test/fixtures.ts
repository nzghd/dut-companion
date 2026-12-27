import { search, type Seed } from '../src';

export const visibleResultLimit = 10;
export type FixtureCase = { query: string; firstId: string; firstTitle: string };

// Test-only fixture shared by desktop and instrumented Android builds. URLs and dates
// stay as in the seed. No runtime clock or account state is injected here.
export function makeBenchmarkSeed(base: Seed): Seed {
  const output: Seed = { ...base, sources: [], guides: [], courses: [], deadlines: [] };
  if (!base.sources.length || !base.guides.length || !base.courses.length) {
    throw new Error('基准数据缺少来源、指南或课程');
  }
  let count = 0;
  for (let block = 0; count < 1000; block++) {
    const key = (id: string) => (block === 0 ? id : `copy-${block}-${id}`);
    const name = (title: string) => `${title} · 样本${String(++count).padStart(4, '0')}`;
    const sourceIds = new Set<string>();
    for (const item of base.sources) {
      if (count === 1000) break;
      output.sources.push({ ...item, id: key(item.id), title: name(item.title) });
      sourceIds.add(item.id);
    }
    for (const item of base.deadlines) {
      if (sourceIds.has(item.sourceId)) {
        output.deadlines.push({ ...item, id: key(item.id), sourceId: key(item.sourceId) });
      }
    }
    for (const item of base.guides) {
      if (count === 1000) break;
      output.guides.push({
        ...item,
        id: key(item.id),
        title: name(item.title),
        steps: item.steps.map((s) => ({ ...s, id: key(s.id), sourceIds: s.sourceIds.map(key) })),
      });
    }
    for (const item of base.courses) {
      if (count === 1000) break;
      output.courses.push({
        ...item,
        id: key(item.id),
        title: name(item.title),
        aliases: [...item.aliases, item.title],
        sourceFolders: item.sourceFolders.map((f) => ({ ...f, sourceId: key(f.sourceId) })),
      });
    }
  }
  return output;
}

export const warmupQueries: string[] = [
  '操作系统',
  '论文软件',
  '美赛',
  '查分',
  '线代',
  '保研',
  '计网',
  '复试',
  '大物',
  '教学通知',
  'MATLAB',
  '本院推荐',
  '课程表',
  '新生',
  '图书馆',
  '组队',
  '文献管理',
  '校园网',
  '考研',
  '竞赛',
];

// Ten groups, each mixing CJK and Latin queries, body matches, aliases and two
// deterministic item lookups. Adjacent expected titles must differ for UI timing.
export const benchmarkQueries: string[] = [
  '线代',
  '保研',
  'MCM',
  '查分',
  '样本0050',
  '大物',
  '论文软件',
  'WebVPN',
  '计网',
  '样本0920',
  'MATLAB',
  '迎新',
  '计算机网络',
  '竞赛',
  '样本0300',
  '学习支持',
  '推免',
  '大物A1',
  '入网',
  '样本0100',
  '线性代数 A',
  '美赛 缴费',
  '复习资料夹',
  'ＯＳ',
  '样本0042',
  '文献检索',
  '软件',
  '招生',
  '校园门户',
  '样本0777',
  '开 发 区 美赛',
  '校园卡',
  '考试',
  '复试',
  '样本0333',
  '线性代数',
  '校园生活',
  '图书馆',
  '课程资料',
  '样本0135',
  '论文',
  '大 物',
  '校园网',
  '数模',
  '样本0666',
  '指南',
  '办事',
  '课程表',
  '保研 推免',
  '样本0015',
  '操作系统',
  'WPS',
  '研究生',
  '新生',
  '样本0008',
  '美赛',
  '引用',
  '本科教务',
  '大学物理',
  '样本0588',
  '算法',
  '查目标院系接收要求',
  '考试范围',
  '组队',
  '样本0800',
  '操统',
  '考研',
  '文献管理',
  '校园地图',
  '样本0690',
  '检索',
  '竞赛专栏',
  '网络原理',
  '选课',
  '样本0301',
  '本院推荐',
  'Office',
  '节次',
  '入学',
  '样本0360',
  'ＭＡＴＬＡＢ',
  '资料下载',
  'ICM',
  '上课时间',
  '样本0540',
  '参考文献',
  '大工迎新网',
  '排名',
  '校外',
  '样本0228',
  '美赛 盘锦',
  '校历',
  '课程',
  '目标院校接收',
  '样本1000',
  '论文写作',
  'i大工',
  '大工生存手册',
  '招生年度2027',
  '样本0999',
];

export function benchmarkCases(base: Seed): {
  seed: Seed;
  warmup: FixtureCase[];
  cases: FixtureCase[];
} {
  const seed = makeBenchmarkSeed(base);
  let previousTitle = '';
  function expected(query: string): FixtureCase {
    const first = search(seed, query)[0];
    if (!first) throw new Error(`测试关键词无返回项 ${query}`);
    if (first.title === previousTitle) throw new Error(`相邻关键词首项相同 ${query}`);
    previousTitle = first.title;
    return { query, firstId: first.id, firstTitle: first.title };
  }
  const warmup = warmupQueries.map(expected);
  const cases = benchmarkQueries.map(expected);
  return { seed, warmup, cases };
}
