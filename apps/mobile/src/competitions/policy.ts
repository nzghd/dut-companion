import { isDate, type Profile } from '@dut/domain';
import {
  applicableRows,
  compact,
  MAX_ROWS,
  type Policy,
  type Rule,
  type PageText,
  type Purpose,
} from './model';
import { all, matchRules, CANONICAL_AI, CANONICAL_MCM } from './catalogue';

const ignore =
  /不含|不包括|不予|不计|除外|不受理|不得|取消|不认|不适用|未纳入|不推荐|未列入|不加分|不在|排除|示例而已/;
const unsafe =
  /https?:|www\.|@|[\\<>]|\d{8,}|身份证|手机号|姓名|学号|获奖学生|个人信息|联系电话|学院公示|验证码/;
const line = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\u0000-\u001F\u007F\u200B\uFEFF]/g, '')
    .trim();
const tight = (s: string) => line(s).replace(/\s+/g, '');
const names =
  /竞赛|大赛|锦标赛|挑战赛|邀请赛|创业赛|联赛|杯赛|比赛|马拉松|黑客松|天梯赛|系列赛|创客赛|创意赛|算法赛|程序赛|设计赛|创新赛|工程赛|评测赛|作品赛|选拔赛|技能赛|对抗赛|邀请赛|机器人赛|公开赛|争霸赛|极客赛|[一-鿿]{2,}杯$|训练计划年会展示|美赛|\b(?:MCM|ICM|ICPC|KDD\s*Cup|RoboMaster|Challenge|Contest|Hackathon|Competition)\b/i;
const badTitle =
  /级别|说明|获奖名单|竞赛目录|竞赛清单|竞赛列表|竞赛名称|加分办法|以下|规则|评价方法|成绩排序|申请条件|奖项设置|上限|荣誉绩点|公示|赛事范围|详见|按照|原则|工作小组|不超过|得分|办法|扣分/;
function titleOK(value: string) {
  return (
    value.length >= 2 &&
    value.length <= 150 &&
    !unsafe.test(value) &&
    !ignore.test(value) &&
    !badTitle.test(value) &&
    !/^(?:competition|contest)\s*(?:name|list|directory|title)$/i.test(value)
  );
}
function created() {
  return 'p' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
export function visibleScope(policy: Policy, profile: Profile) {
  if (policy.faculty && profile.faculty && policy.faculty !== profile.faculty) return '学院不符';
  if (policy.cohort && profile.cohort && policy.cohort !== profile.cohort) return '入学年级不符';
  if (!policy.faculty || !policy.cohort || !profile.cohort || !profile.faculty)
    return '学院或入学年级待确认';
  return policy.kind === 'ai24'
    ? '学院、年级相符，限人工智能未来技术班和创新班'
    : '学院和年级相符，专业仍需核对';
}
export function ruleLabel(r: Rule) {
  return [
    '第 ' + r.page + ' 页',
    r.section,
    r.number ? '第 ' + r.number + ' 项' : '',
    r.level ? r.level + (/[类级]$/.test(r.level) ? '' : ' 类') : '',
    r.from ? '证书自 ' + r.from + ' 起' : '',
    r.through ? '证书至 ' + r.through + ' 止' : '',
    r.edited ? '手动调整' : r.scan ? '扫描识别' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
export function summaryFor(list: Policy, date: string) {
  const rows = applicableRows(list, date);
  const linked = new Set<Rule>();
  const refs = new Map<Rule, string[]>();
  const ids = new Set<string>();
  for (const c of ['mcm27' as const, ...all]) {
    for (const { rule } of matchRules(rows, c)) {
      const id = c === 'mcm27' ? 'source:mcm27' : 'contest:' + c.id;
      ids.add(id);
      linked.add(rule);
      refs.set(rule, [...(refs.get(rule) || []), id]);
    }
  }
  const distinct = new Set([...linked].map((r) => compact(r.title))).size;
  return { rows, linked, refs, ids, distinct };
}
function parsePeriod(v: string) {
  const m = v.match(/证书(?:获取|获得)时间在(\d{4})年(\d{1,2})月(\d{1,2})日(?:及)?(之前|之后)/);
  if (!m) return;
  const date = [m[1], m[2].padStart(2, '0'), m[3].padStart(2, '0')].join('-');
  if (isDate(date)) return m[4] === '之前' ? { through: date } : { from: date };
}
function parseSplitTables(pages: PageText[]) {
  const rows: Rule[] = [];
  let section = '',
    period: Pick<Rule, 'through' | 'from'> = {};
  for (const p of pages) {
    for (const raw of p.text.split('\n')) {
      const s = tight(raw);
      const header = s.match(/^表(\d+\.\d+).{0,20}(科技创新|专业素养)类推荐竞赛列表/);
      if (header) {
        section = '表 ' + header[1] + ' · ' + header[2];
        period = {};
        continue;
      }
      if (!section) continue;
      if (/^各级别推荐|^表3|^附件2/.test(s)) {
        section = '';
        continue;
      }
      const dates = parsePeriod(s);
      if (dates) {
        period = dates;
        continue;
      }
      for (const m of s.matchAll(/(\d{1,2})([^0-9].{1,149}?)([ABCDE])(?=\d{1,2}[^0-9]|$)/g)) {
        const title = m[2];
        if (!titleOK(title) || !names.test(title)) continue;
        rows.push({
          title,
          level: m[3],
          section,
          number: Number(m[1]),
          page: p.page,
          ...period,
          ...(p.scan ? { scan: true } : {}),
        });
      }
    }
  }
  return rows;
}
function fixScan(s: string) {
  return s
    .replace(/RobpoMaster/g, 'RoboMaster')
    .replace(/(?:[鹤省叡]抗|睿杭)机器人开发者大赛(?=\(RAICOM)/i, '睿抗机器人开发者大赛')
    .replace(/中国高校[知等智]能机器[人入]创意大赛/, '中国高校智能机器人创意大赛')
    .replace(/(国际大学生数学建模竞赛)\(C?MCM[VY/|]ICM\)/i, '$1(MCM/ICM)')
    .replace(/(大赛)[一二](?=Robo|大数据)/, '$1—')
    .replace(/百度之星[.,，]程序/, '百度之星·程序');
}
function mathRules(pages: PageText[]) {
  const rows: Rule[] = [];
  // Only retain competitions found in the document. Regroup sentences
  // separated across lines before checking for the explicitly scored events.
  const special = [
    '阿里巴巴全球数学竞赛',
    '丘成桐大学生数学竞赛',
    '全国大学生数学竞赛',
    '中国国际“互联网+”大学生创新创业大赛',
    '“挑战杯”大学生课外学术科技作品竞赛',
    '“挑战杯”大学生创业计划大赛',
  ];
  let last = 0;
  for (const p of pages) {
    const text = compact(p.text);
    const scan = p.scan ? { scan: true } : {};
    if (text.includes('分别计') || text.includes('创新创业竞赛得分')) {
      for (const title of special) {
        if (text.includes(compact(title)))
          rows.push({ title, section: '正文 · 单列竞赛', page: p.page, ...scan });
      }
    }
    const list = p.text.split('\n').map(tight);
    if (
      !/竞赛名称|广泛认可/.test(text) &&
      !last &&
      !list.some((s) => s.includes('大学生') && s.includes('|'))
    )
      continue;
    for (const s of list) {
      const m = s.match(/^(.{0,5})[|｜](.+)$/) || s.match(/^(\d{1,2})[.、,]?(.+)$/);
      if (!m) continue;
      const title = fixScan(m[2]);
      if (!titleOK(title) || !names.test(title)) continue;
      // On scanned tables a column of one-digit ordinals is especially
      // unreliable. Only show a number if it agrees with the observed order.
      const n = Number(m[1]);
      last++;
      rows.push({
        title,
        section: '附件 2 · 相关竞赛',
        page: p.page,
        ...(n === last ? { number: n } : {}),
        ...scan,
      });
    }
  }
  return rows;
}
function genericRules(pages: PageText[]) {
  const rows: Rule[] = [];
  const seen = new Set<string>();
  const dictionary = new Map<string, string>([
    [CANONICAL_AI, CANONICAL_AI],
    ['全球校园AI算法精英大赛', '全球校园AI算法精英大赛'],
    ['华为ICT大赛', '华为ICT大赛'],
    [CANONICAL_MCM, CANONICAL_MCM],
    ['美国大学生数学建模竞赛', '美国大学生数学建模竞赛'],
    ['全国大学生数学建模竞赛', '全国大学生数学建模竞赛'],
    ['MCM/ICM', 'MCM/ICM'],
  ]);
  for (const c of all) dictionary.set(c.title, c.title);
  const exact = new Map([...dictionary].map(([s, v]) => [compact(s), v]));
  let exclude = false;
  for (const p of pages) {
    for (const raw of p.text.split(/\n|[;；]/)) {
      let s = line(raw);
      if (!s || s.length > 400) continue;
      if (
        /^(?:[一二三四五六七八九十]+[.、])?(?:以下|下列)?(?:不计分|不予认定|不纳入|排除)(?:的)?(?:竞赛|赛事|项目|名单|如下|范围|清单|目录)*[:：]?$/.test(
          s,
        )
      )
        exclude = true;
      if (
        /^(?:[一二三四五六七八九十]+[.、])?(?:以下|下列)?(?:认定|纳入|推荐|认可|计分)(?:的)?(?:竞赛|赛事|项目|名单|如下|范围|清单|目录)*[:：]?$/.test(
          s,
        )
      )
        exclude = false;
      if (exclude || ignore.test(s) || unsafe.test(s)) continue;
      const prefix = s.match(/^\(?(\d{1,3})(?:[.)、\s|]+|(?=[中国全美华]))/);
      if (prefix) s = s.slice(prefix[0].length);
      const front = s.match(/^(?:级别\s*)?([A-E][+-]?)(?:类|级|[.、|\s:])\s*/);
      const level =
        front ||
        (/[\s|\u4e00-\u9fff][A-E][+-]?(?:类|级)?$/.test(s) ? s.match(/([A-E][+-]?)(?:类|级)?$/) : null);
      if (level) s = (front ? s.slice(level[0].length) : s.slice(0, level.index)).trim();
      s = s
        .replace(/^(?:赛事|竞赛|项目)?名称[:：]/, '')
        .replace(/^[|、，.：:\s]+|[|、，.。；\s]+$/g, '');
      const title = exact.get(compact(s)) || s;
      if (!titleOK(title) || (!exact.has(compact(s)) && !names.test(title))) continue;
      const key = [p.page, compact(title), level?.[1]].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        title,
        page: p.page,
        ...(prefix && +prefix[1] > 0 ? { number: +prefix[1] } : {}),
        ...(level ? { level: level[1] } : {}),
        ...(p.scan ? { scan: true } : {}),
      });
    }
  }
  return rows;
}
export function readPolicy(pages: PageText[]): Policy {
  if (
    !pages.length ||
    pages.length > 50 ||
    pages.some((p, i) => p.page !== i + 1 || p.text.length > 18000)
  )
    throw Error('页数或文字量超出范围，请仅选择竞赛目录所在页。');
  const allText = pages.map((x) => tight(x.text)).join('\n');
  const first = tight(pages[0].text).slice(0, 300);
  if (
    /期刊名称|期刊目录|期刊列表|论文期刊/.test(first) &&
    !/(竞赛名称|竞赛清单|推免.*细则)/.test(first)
  )
    throw Error('这是期刊目录，无法用来找比赛。请选择含竞赛名称的附件，已保存的目录保持不变。');
  // A policy can describe the name requirement without containing an actual roster.
  if (
    /(?:姓名.{0,30}学号|学号.{0,30}姓名)/.test(allText) ||
    pages.some((p) =>
      p.text
        .split('\n')
        .some((raw) =>
          /^(?:序号[|,，]?)?(?:学生|获奖者)?姓名(?:$|[|,，:：]|学院|专业|班级|年级|成绩|竞赛名称|赛事名称)/.test(
            tight(raw),
          ),
        ),
    )
  )
    throw Error('检测到个人名单。请改用不含姓名和学号的竞赛认定目录。');
  if (
    /(?:拟录取|推免生|推荐免试|推免资格|奖学金获得者|学生|获奖|公示)名单/.test(first) &&
    /姓名|学号|学生姓名/.test(first)
  )
    throw Error('检测到个人名单。请改用不含姓名和学号的竞赛认定目录。');
  const cohort = Number(first.match(/(20\d\d)级/)?.[1]) || null;
  const faculty = first.includes('未来技术学院')
    ? 'future-ai'
    : first.includes('数学科学学院')
      ? 'math'
      : first.includes('软件学院')
        ? 'software'
        : null;
  // Only attach page-specific summaries when the corresponding edition and
  // layout are present. A cropped list or a later revision uses generic review.
  const page = (n: number) => tight(pages[n - 1]?.text || '');
  const ai =
    cohort === 2024 &&
    faculty === 'future-ai' &&
    first.includes('人工智能') &&
    first.includes('创新班') &&
    first.includes('未来技术班') &&
    first.includes('推免') &&
    page(3).includes('不多于3项') &&
    page(3).includes('不多于2项') &&
    page(4).includes('大连理工大学组织推荐参赛') &&
    page(4).includes('实质性不同') &&
    page(6).includes('2025年10月25日及之前') &&
    page(6).includes('2025年10月26日及之后') &&
    page(6).includes('表1.1') &&
    page(7).includes('表1.2') &&
    page(7).includes('表2.1') &&
    page(8).includes('表2.2') &&
    page(9).includes('竞赛积分');
  const math =
    cohort === 2024 &&
    faculty === 'math' &&
    first.includes('免试攻读') &&
    allText.includes('阿里巴巴全球数学竞赛') &&
    page(3).includes('全国大学生数学竞赛') &&
    page(3).includes('附件2') &&
    /3、2、1、0[.。]5分/.test(page(3)) &&
    page(9).includes('竞赛名称') &&
    page(10).includes('竞赛');
  const purpose: Purpose = /推免|免试攻读/.test(first)
    ? '推免'
    : /奖学金|评优/.test(first)
      ? '奖学金'
      : /校级建议|大连理工大学.*竞赛.*建议目录/.test(first)
        ? '校级建议'
        : '其他';
  const rows = ai ? parseSplitTables(pages) : math ? mathRules(pages) : genericRules(pages);
  if (ai && rows.some((r) => !r.through && !r.from))
    throw Error('证书时间与竞赛表未能对应。请检查日期，或按时期分开粘贴名称。');
  if (!rows.length)
    throw Error('未读到可靠的赛事名称。请选竞赛清单所在页，或粘贴名称逐行核对。已保存的目录保持不变。');
  if (rows.length > MAX_ROWS) throw Error('目录超过 500 项，请按专业或年级分开导入。');
  const prefix = ai ? '人工智能两班' : math ? '数学科学学院' : faculty === 'software' ? '软件学院' : '';
  const label = [prefix, cohort ? cohort + ' 级' : '', (purpose === '其他' ? '' : purpose) + '竞赛目录']
    .filter(Boolean)
    .join(' · ');
  return {
    id: created(),
    label,
    purpose,
    faculty,
    cohort,
    kind: ai ? 'ai24' : math ? 'math24' : 'general',
    pages: pages.length,
    scans: pages.filter((p) => p.scan).length,
    rows,
  };
}
export const notes = {
  ai24: [
    '第 6–8 页按获奖证书日期分表。2025-10-25 及以前查表 1，次日起查表 2。未填日期时同时展示两套依据。',
    '第 3–4 页要求由大工组织推荐参赛。科技创新最多 3 项，专业素养最多 2 项，同一作品取最高分，作品须有实质区别。',
    '第 8–9 页要求及时申报。国际奖项对应等级、团队排名及最终计分由学院认定。',
  ],
  math24: [
    '第 2–3 页单列部分数学和创新创业竞赛。第 9–10 页是附件 2，采用另一套计分规则。',
    '第 3 页列明附件 2 全国特等、金、银、铜奖分别参考 3、2、1、0.5 分。仅设一二三等奖时可依次参照金银铜。',
    '团队贡献和名次影响个人计分。大一至大三同项只计一次，多次参赛或多个级别取最高分。',
  ],
  general: ['仅按核对过的名称和已识别的级别查找。适用范围、日期、排除条款及奖项认定请查原文。'],
};
