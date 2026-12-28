export const sections = ['数学与基础', '计算机与软件', '物理与工程', '通识与工具'] as const;
type Group = (typeof sections)[number];

function subject(title: string, group: Group, ...aliases: string[]) {
  return { title, group, aliases };
}

// Navigation topics are not class IDs. Keep the label supplied by each repository on its own record.
export const subjects = {
  linear: subject('线性代数', sections[0], '线代', '线性代数A', '线代A', 'Linear Algebra'),
  calculus: subject(
    '高等数学',
    sections[0],
    '工科数学',
    '工科数学与高等数学',
    '工数',
    '高数',
    '高等数学A2',
    '高数上',
    '高数下',
    '高等数学上',
    '高等数学下',
    '微积分',
    'Calculus',
  ),
  prob: subject(
    '概率与统计',
    sections[0],
    '概率统计',
    '概率论',
    '概率论与数理统计',
    '概率论与统计',
    '数理统计',
    '概统',
  ),
  complex: subject('复变函数', sections[0], '复变', '复分析'),
  matrix: subject('矩阵与数值计算', sections[0], '数值分析', '矩阵计算', '计算方法'),
  optim: subject('优化方法', sections[0], '最优化', '优化理论'),
  os: subject('操作系统', sections[1], 'OS', '操统'),
  net: subject('计算机网络', sections[1], '计网', '计算机网', '网络原理', 'Computer Networking'),
  db: subject('数据库系统', sections[1], '数据库', 'DBMS', '数据库原理', '数据库概论'),
  algo: subject('算法设计与分析', sections[1], '算法分析与设计', '算法'),
  oop: subject('面向对象程序设计', sections[1], '面向对象', 'OOP'),
  engineering: subject('软件工程', sections[1], '软工', '软件工程概论'),
  graphics: subject('计算机图形学', sections[1], '图形学', 'CG'),
  arch: subject('计算机组织与结构', sections[1], '计算机组成', '计组', '计算机组成原理'),
  embedded: subject('嵌入式软件设计', sections[1], '嵌入式'),
  basics: subject('大学计算机', sections[1], '大计', '计算机基础'),
  physics: subject('大学物理 A1', sections[2], '大物', '大物A1', '大学物理', '物理A1'),
  physics2: subject('大学物理 A2', sections[2], '大物A2', '物理A2', '大物'),
  lab: subject('大学物理实验', sections[2], '大物实验', '物实', '大物', '物理实验'),
  analog: subject('模拟电路', sections[2], '模电', '模拟电子技术'),
  survey: subject('测量学', sections[2], '工程测量'),
  economics: subject('经济学原理', sections[3], '经济学', '微观经济', '宏观经济'),
  history: subject('中国近现代史纲要', sections[3], '近现代史', '史纲', '近代史'),
  nutrition: subject('营养与健康', sections[3], '营养学'),
  library: subject(
    '图书与文献检索',
    sections[3],
    '图书馆',
    '教材',
    '图书检索',
    '文献资源',
    '数据库导航',
  ),
};
export type SubjectId = keyof typeof subjects;
export const subjectIds = Object.keys(subjects) as SubjectId[];
export function isSubject(id: string): id is SubjectId {
  return Object.prototype.hasOwnProperty.call(subjects, id);
}
export const categories = [
  '全部',
  '目录',
  '笔记',
  '讲义',
  '习题',
  '实验',
  '教材',
  '网课',
  '检索',
] as const;
export type Category = Exclude<(typeof categories)[number], '全部'>;
export const channels = ['全部', '校方', '社区', '开放', '原创'] as const;
export type Channel = Exclude<(typeof channels)[number], '全部'>;
export type Exercise = {
  concept: string;
  question: string;
  solution: string;
  check: string;
  answer: string;
};
export type Material = {
  readonly id: string;
  readonly subject: SubjectId;
  readonly title: string;
  readonly category: Category;
  readonly channel: Channel;
  readonly provider: string;
  readonly note: string;
  readonly keywords: string;
  readonly url?: string;
  readonly repository?: 'libdlut' | 'ssdut';
  readonly location?: string;
  readonly folderId?: string;
  readonly format?: string;
  readonly exercise?: Exercise;
};
export const checkedOn = '2026-12-28';
