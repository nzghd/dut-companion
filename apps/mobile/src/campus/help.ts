import type { Campus } from '@dut/domain';
import { railHelp, requestedTrip } from './rail';
import type { PageKey } from './references';

const intents = {
  study: /自习|自修|座位|插座|插电|充电位|占座|学习空间|图书馆.{0,5}(?:几点|开门|开馆|闭馆|时间)/,
  travel:
    /送站|接站|班车|校车|跨校区|虎跃|高铁站|火车站|营口东|盘锦(?:北)?站|公交|(?:校区|校园|公共|假期)?交通(?:服务|路线|方式)?$|怎么(?:回|去)学校/,
  power: /停电|断电|停水|供电|供水|停暖|停网/,
  admission: /复试|拟录取|调档|提档函|研究生招生|硕士招生|^研究生$/,
  exchange:
    /留学生|汉语|语伴|国际生|国际学生|来华|中文课|练中文|中文角|^国际$|chineselanguage|learnchinese|languagepartner|internationalstudent/,
  work: /实习|招聘|求职|找工作|校招|春招|秋招|双选会|就业|简历投递|设计院/,
  lecture: /讲座|学术报告|学术讲坛|学术沙龙/,
} as const;
export type Intent = keyof typeof intents;
export function studentIntent(input: string) {
  const q = input.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  return (Object.keys(intents) as Intent[]).find((key) => intents[key].test(q));
}
export function requestedCampus(text: string, fallback: Campus): Campus {
  if (/盘锦|营口东/.test(text)) return 'panjin';
  if (/开发区|软件园校区/.test(text)) return 'kaifaqu';
  if (/凌水|主校区|伯川|令希/.test(text)) return 'lingshui';
  return fallback;
}
export type Help = {
  title: string;
  body: string;
  detail?: string;
  warning?: string;
  links: PageKey[];
  more?: string;
};
export function helpFor(intent: Intent, campus: Campus, input: string, host = ''): Help {
  switch (intent) {
    case 'study':
      if (campus === 'kaifaqu')
        return {
          title: '开发区图书馆 · 三层阅览室',
          body: '带电脑可先找三层带插座的独立卡位。图书馆常规开放时间为 08:00–22:00。未接入实时余座，假期请核对临时通知。',
          detail:
            '三层设施依据 2024 年分馆介绍。五层另设自主学习空间，2025 年通知要求报名并绑定座位，绑定者优先。新学期请先问服务台。',
          links: ['outlets', 'hours', 'study'],
        };
      if (campus === 'panjin')
        return {
          title: '盘锦校区图书馆 · 07:00–22:00',
          body: '这是常规馆时。节假日、具体自习室和座位用电请向分馆核实，未接入实时余座。',
          links: ['hours', 'pj'],
        };
      if (campus === 'lingshui')
        return {
          title: '伯川、令希图书馆 · 07:00–22:00',
          body: '常规馆时，假期另查。需要插座可看共享自习空间，座位按月预约，未接入实时余座。',
          detail:
            '2026–2027 学年第一学期通知中，2027 年毕业本科生可经教务系统预约第一教学馆四楼中厅。其他学段和新学期请核对最新通知。设施说明只适用于共享自习空间。',
          links: ['hours', 'reserve', 'studyPolicy'],
        };
      return {
        title: '自习地点与开放时间',
        body: '选一个校区看馆舍、常规开放时间和使用条件。这里选择的校区不会修改个人资料。',
        links: ['hours'],
      };
    case 'travel':
      if (campus === 'panjin') return railHelp(requestedTrip(input));
      if (campus === 'kaifaqu')
        return {
          title: '开发区校区交通',
          body: '可查综合办公室的来校路线。未核实当日班车和假期送站安排，请另查校区通知。',
          links: ['transport', 'kfq'],
        };
      if (campus === 'lingshui')
        return {
          title: '凌水校区交通',
          body: '未核实当日送站班次。去盘锦请切到盘锦线路，报到日接站与日常班车分开安排。',
          links: ['directions', 'logistics'],
        };
      return {
        title: '校区交通与送站',
        body: '先选校区查看路线。盘锦校区往返营口东站有常规班车，假期可能调整。',
        links: ['bus', 'pj'],
      };
    case 'power':
      return {
        title: '水电与临时服务通知',
        body: '这里只收录近期公开消息。没有搜到通知也可能有临时调整，请按楼栋和日期核对。',
        links:
          campus === 'kaifaqu'
            ? ['kfq', ...(/停电|断电|供电/.test(input) ? ['outage' as const] : [])]
            : campus === 'panjin'
              ? ['pj', 'logistics']
              : ['logistics', 'maintenance'],
      };
    case 'admission': {
      const records = /调档|提档函/.test(input);
      const arts = host === 'fhss' || input.includes('人文');
      return {
        title: records ? '拟录取后 · 调档函' : arts ? '人文学院 · 研究生招生' : '研究生招生与复试',
        body: records
          ? '先核对入学年份、硕士或博士、定向类别，再查调档函领取方式、寄送地址和截止日。2026 年通知仅作历史参考。'
          : arts
            ? '查硕士复试，可到「学院公示」找 2026 年 3 月 20 日的复试录取办法。往年文件只供准备材料参考，博士、推免和本年度统考各看对应通知。'
            : '复试要看报考院系当年的实施细则。先确认硕士或博士、招生年度和专业，再核对资格审查材料与时间。',
        links: records ? ['grad', 'records'] : arts ? ['fhssAdmissions', 'fhss', 'grad'] : ['grad'],
      };
    }
    case 'exchange':
      return {
        title: '国际教育学院 · International students',
        body: '找语伴可咨询学生事务办公室，汉语课程可查语言项目。目前没有已确认的语伴招募。',
        detail:
          'Ask the Student Affairs Office about language exchange. Check the dates before signing up for classes or activities.',
        links: ['internationalOffice', 'chinese', 'sie'],
      };
    case 'work': {
      const design = /设计院|建筑/.test(input);
      const internship = /实习/.test(input);
      return {
        title: '企业实习与校招',
        body: design
          ? '电气学院 2026 年 12 月 9 日转发了湖南省电力设计院 2027 届简章，含结构、测绘等方向。是否仍能投递、是否来校请到就业网和单位原站核对。'
          : internship
            ? '到就业网选「招聘信息 → 实习」。校外若只显示临时页面，也可查盘锦实习目录。部分信息已过期，先核对毕业年份、工作城市和截止日。'
            : '找企业来校的场次，可查就业网「专场招聘」。找岗位可看「招聘信息」。校外若只显示临时页面，可在校内网查看。',
        detail:
          '第一份简历可先写一页，列出预计毕业时间、到岗周期和最相关的两个项目。保存招聘原文，单独记录投递截止日和回复进度。',
        links: design ? ['powerDesign', 'jobs', 'design'] : ['jobs', 'internships'],
        more: internship && input.trim() !== '实习' ? '实习' : undefined,
      };
    }
    case 'lecture':
      return {
        title: '找一场能参加的讲座',
        body: '校区筛选按发布单位归类，快截止按报名等截止日筛选。到场前请核对开讲时间、地点和预约要求。',
        links:
          campus === 'panjin'
            ? ['pj']
            : campus === 'kaifaqu'
              ? ['softwareTalks']
              : ['mathTalks', 'aiTalks'],
        more: input.trim() !== '讲座' ? '讲座' : undefined,
      };
  }
}
