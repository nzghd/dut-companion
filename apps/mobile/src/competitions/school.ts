import { beijingDate, daysBetween, type Profile } from '@dut/domain';
import { registration, programmingStatus } from '@dut/content/src/notices/registration';
export { programmingStatus, programmingScope } from '@dut/content/src/notices/registration';
import { compact, contestText, type Rule } from './model';
import type { Filter } from './catalogue';
import type { Source } from '@dut/domain';
const common = {
  publisher: '大连理工大学创新创业学院',
  kind: 'official',
  openMode: 'systemBrowser',
  category: 'policy',
  evidence: 'publicPage',
  checkedAt: '2026-12-28',
  keywords: [],
} as const;
export const directory: Source = {
  ...common,
  keywords: ['校级目录', '建议目录'],
  id: 'dut-2026-contests',
  title: '大连理工大学竞赛目录（2026 年）',
  publishedOn: '2026-05-18',
  url: 'https://chuangxin.dlut.edu.cn/info/1018/16217.htm',
  note: '各单位参考本建议目录确认本单位的科创竞赛认定目录。',
  scopeNote: '校级建议，具体查学院细则。',
};
export const ict: Source = {
  ...common,
  keywords: ['华为 ICT'],
  id: 'dut-ict-11',
  title: '关于组织参加第十一届华为 ICT 大赛报名通知',
  publishedOn: '2026-09-11',
  url: 'https://chuangxin.dlut.edu.cn/info/1020/16867.htm',
  note: '通知列有多个赛项，实践赛时间不能套用到其他赛项。',
  scopeNote: '核对赛项和晋级资格。',
};

export interface CampusReference {
  source: Source;
  aliases: string[];
  historical: boolean;
}
function link(
  code: number,
  day: string,
  title: string,
  aliases: string[],
  note: string,
  historical = true,
): CampusReference {
  return {
    aliases,
    historical,
    source: {
      ...common,
      keywords: aliases,
      id: 'dut-competition-' + code,
      title,
      publishedOn: day,
      url: 'https://chuangxin.dlut.edu.cn/info/1020/' + code + '.htm',
      note,
      scopeNote: '仅供核对本届安排。',
    },
  };
}
const aliases = [
  '大连理工大学大学生程序设计竞赛',
  '大工程序设计竞赛',
  '程序设计校赛',
  'ACM 集训队',
  'DOJ',
];
export const programming: CampusReference = {
  aliases,
  historical: false,
  source: {
    ...common,
    id: registration.eventId,
    url: registration.url,
    title: registration.title,
    keywords: aliases,
    publishedOn: registration.publishedOn,
    checkedAt: registration.verifiedAt,
    note: '单人校赛。2027 年 1 月 9 日 13:30–17:30 比赛。请提前通过校园网注册 DUT Online Judge 并报名。学校提供比赛电脑。校赛可供集训队选拔参考，不能等同 ICPC 国赛。',
    scopeNote: '仅供核对本届安排。',
  },
};
export const signUpDay = registration.day;
export const signUpEnds = registration.deadline;
export const schools: CampusReference[] = [
  programming,
  { source: ict, aliases: ['华为ICT大赛'], historical: true },
  link(
    17067,
    '2026-10-21',
    '2026–2027 大工信息安全竞赛',
    ['全国大学生信息安全竞赛', '大连理工大学信息安全竞赛'],
    '校内作品赛。组队报名已结束，指南另列作品提交阶段。请区分校赛和全国赛。',
  ),
  link(
    16947,
    '2026-09-28',
    '2026 大工 FPGA 创新设计竞赛',
    ['全国大学生FPGA创新设计竞赛', '全国大学生嵌入式芯片与系统设计竞赛'],
    '校赛参考全国嵌入式芯片与系统设计竞赛的 FPGA 赛项要求。',
  ),
  link(
    16497,
    '2026-06-18',
    '2026 大工工程实践与创新能力大赛',
    ['中国大学生工程实践与创新能力大赛'],
    '第二轮校内通知。请区分校内报名与各平台的报名。',
  ),
  link(
    16327,
    '2026-05-28',
    '第 15 届“中国软件杯”大工选拔赛',
    ['中国软件杯大学生软件设计大赛'],
    '本届校赛报名和提交作品有共同截止时间，入群不能替代参赛报名。',
  ),
  link(
    16277,
    '2026-05-19',
    '2026 高教社杯全国大学生数学建模竞赛',
    ['全国大学生数学建模竞赛', '高教社杯', 'CUMCM', '国赛数学建模'],
    '大工校内报名通知。与美国大学生数学建模竞赛、统计建模大赛分别查阅。',
  ),
  link(
    15897,
    '2026-04-10',
    '第 28 届中国机器人及人工智能大赛校赛',
    ['中国机器人及人工智能大赛'],
    '校内选拔赛，请核对具体赛项和晋级要求。',
  ),
  link(
    15747,
    '2026-03-26',
    '2026 中国大学生计算机设计大赛选拔赛',
    ['中国大学生计算机设计大赛', '全国大学生计算机设计大赛'],
    '大工选拔赛方案，包含作品分类与提交要求。',
  ),
  link(
    15647,
    '2026-03-18',
    '第 28 届外研社·国才杯英语辩论校赛',
    ['外研社全国大学生英语系列赛', '英语辩论'],
    '仅供核对辩论赛，演讲、写作、阅读等赛项请另查。',
  ),
  link(
    15637,
    '2026-03-17',
    '第 12 届全国大学生统计建模大赛',
    ['全国大学生统计建模大赛'],
    '2026 年参赛通知。与全国大学生数学建模竞赛分别查阅。',
  ),
  link(
    15557,
    '2026-03-10',
    '2026 中国高校计算机大赛 · 天梯赛',
    ['中国高校计算机大赛', '团体程序设计天梯赛'],
    '凌水校区选拔通知。只涉及团体程序设计天梯赛。',
  ),
  link(
    15457,
    '2026-03-01',
    '第 17 届中国大学生服务外包创新创业大赛',
    ['中国大学生服务外包创新创业大赛', '全国大学生服务外包创新创业大赛'],
    '本届校内选拔安排，后续还有区域赛和国赛。',
  ),
  link(
    15417,
    '2026-01-15',
    '2026 大工智能车竞赛寒假校赛',
    ['全国大学生智能汽车竞赛'],
    '备战全国大学生智能汽车竞赛的校内活动。',
  ),
  link(
    15187,
    '2025-11-27',
    '第 17 届蓝桥杯主校区校赛',
    ['蓝桥杯全国软件和信息技术专业人才大赛', '蓝桥杯'],
    '主校区往届通知，请另查新一届报名和其他校区安排。',
  ),
];
export function schoolLinks(rule: Rule) {
  const name = compact(rule.title);
  return schools.filter(({ aliases }) =>
    aliases.some((alias) => {
      const key = compact(alias);
      return (
        (alias === '团体程序设计天梯赛' && name.includes(key)) ||
        name === key ||
        (key.length > 6 && name.startsWith(key) && /^\d/.test(name.slice(key.length)))
      );
    }),
  );
}
const labels = new Map(
  schools.map((r) => [
    r,
    contestText([
      r.source.title,
      ...r.aliases,
      ...(r === programming ? [registration.noticeTitle] : []),
    ]),
  ]),
);
export function schoolMatches(q: string) {
  const terms = q
    .split(/[\s,、，]+/)
    .map(compact)
    .filter(Boolean);
  if (terms.some((t) => ['mcm', 'icm', 'mcmicm'].includes(t))) return [];
  return schools.filter((r) => terms.every(labels.get(r)!));
}

export function schoolResults(
  query: string,
  options: {
    profile: Profile;
    now: number;
    active: readonly Filter[];
    status: string;
    rules?: Rule[];
    verified?: boolean;
  },
) {
  const { profile, now, active, status, rules } = options;
  const candidates = schoolMatches(query);
  const linked = rules && new Set(rules.flatMap(schoolLinks));
  const today = beijingDate(now);
  const eligibility = programmingStatus(profile, now, options.verified);
  const bySignup = active.includes('报名候选') || active.includes('7 天内截止');
  const matches: CampusReference[] = [];
  let needsProfile = false;
  for (const item of candidates) {
    if (linked && !linked.has(item)) continue;
    if (item.source.publishedOn && item.source.publishedOn > today) continue;
    // Only the programming notice has a verified signup time and scope.
    const closed = item.historical || (item === programming && eligibility === 'closed');
    const eligible = item === programming && eligibility === 'candidate';
    const group = closed ? '历史通知' : eligible ? '可加入计划' : '待核对';
    if (status !== '全部' && group !== status) continue;
    const fits = active.every((f) => {
      if (f === '报名候选') return item === programming;
      if (f === '7 天内截止') return item === programming && daysBetween(today, signUpDay) <= 7;
      if (f === '已截止') return closed;
      return false;
    });
    if (!fits) continue;
    if (bySignup && !eligible) {
      // Keep an incomplete profile distinct from both a confirmed candidate and no result.
      if (item === programming && eligibility === 'incomplete') needsProfile = true;
      continue;
    }
    matches.push(item);
  }
  return { matches, needsProfile };
}
