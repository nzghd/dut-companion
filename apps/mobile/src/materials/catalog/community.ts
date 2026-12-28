import type { Category, Material, SubjectId } from './subjects';

export const repositories = {
  libdlut: {
    slug: 'libdlut/libdlut',
    title: 'libdlut',
    branch: 'master',
    revision: '6aa936fc82de4cf6a8fdafebbce0d438b95cc058',
  },
  ssdut: {
    slug: 'zhg1997/ssdut',
    title: 'ssdut · 软件学院',
    branch: 'master',
    revision: '03ec03549a29a8c58d63144b7ad564ccd5b10060',
  },
} as const;

type Repo = keyof typeof repositories;
type Folder = readonly [SubjectId, Repo, string, string];
// Exact root paths reviewed against the two Git trees. No guessing from the course title.
const folders = {
  linear: [
    'linear',
    'libdlut',
    '线性代数A',
    '按章找矩阵、行列式、向量空间和上机资料。名称中的 A 需与你的课程代码核对。',
  ],
  linearSoft: [
    'linear',
    'ssdut',
    '线性代数',
    '软件学院的往期资料。文件名中的“近三年”指整理当时，不代表最近三个学年。',
  ],
  os: ['os', 'libdlut', '操作系统', '2017 年分章课件，含进程、调度、存储、设备与文件管理。'],
  osSoft: ['os', 'ssdut', '操作系统', '软件学院历史复习材料，可查进程、文件和上机练习。'],
  net: [
    'net',
    'libdlut',
    '计算机网络',
    '收录一份网络课程笔记。需要按术语和 IP 地址计算查找时，可另看软件学院目录。',
  ],
  netSoft: [
    'net',
    'ssdut',
    '计算机网络',
    '软件学院历史复习课资料，含术语对照、IP 地址计算和习题讲解。',
  ],
  physics: [
    'physics',
    'libdlut',
    '大学物理A1',
    '往年练习与参考材料。优先按教师公布的章节和当学期作业独立练习。',
  ],
  lab: [
    'lab',
    'libdlut',
    '大物实验',
    '可按实验名称查找历史预习要求和讲义。请用自己的实验数据完成报告。',
  ],
  complex: [
    'complex',
    'libdlut',
    '复变函数',
    '按年份整理的练习资料，包含 2013、2016 和 2018 年的文件。',
  ],
  calculus: [
    'calculus',
    'libdlut',
    '工数',
    '包含高数上笔记、高等数学 A2 和上机资料，目录内有不同课程版本。',
  ],
  db: ['db', 'libdlut', '数据库', '按章整理的数据库讲义，含关系模型、SQL、恢复和并发控制。'],
  dbSoft: ['db', 'ssdut', '数据库系统', '软件学院不同教学班的历史目录，按自己的章节安排选读。'],
  algo: ['algo', 'libdlut', '算法', '按章节整理的课件。注意教材版本，章节号可能不同。'],
  graphics: ['graphics', 'libdlut', '图形学', '计算机图形学概述、基本图形生成、二维和三维变换等资料。'],
  engineering: ['engineering', 'libdlut', '软件工程', '从需求分析到系统设计、测试和维护的课件目录。'],
  oop: ['oop', 'libdlut', '面向对象程序设计', '一份面向对象程序设计笔记。请核对授课语言。'],
  history: ['history', 'libdlut', '近现代史', '中国近现代史纲要的往年复习资料与教学要点。'],
  economics: [
    'economics',
    'libdlut',
    '经济学原理',
    '分章课件，包含供需、市场结构、通胀与宏观经济政策。',
  ],
  nutrition: [
    'nutrition',
    'libdlut',
    '营养与健康课件2017',
    '2017 年通识课历史材料，适合核对课程概念。',
  ],
  survey: ['survey', 'libdlut', '测量学', '历史测量学习题目录，使用前先核对适用专业和授课内容。'],
  prob: ['prob', 'ssdut', '概率统计', '软件学院往年练习与参考内容。请先独立作答，核对所学教材范围。'],
  optim: ['optim', 'ssdut', '优化方法', '软件学院按年份整理的练习和分章课件。'],
  analog: ['analog', 'ssdut', '模拟电路', '目录中混有数电与模电资料，请按实际章节选取。'],
  matrix: [
    'matrix',
    'ssdut',
    '矩阵与数值计算',
    '软件学院计算方法课件和往年练习，涉及特征值与共轭梯度。',
  ],
} as const satisfies Record<string, Folder>;
type FolderKey = keyof typeof folders;

// Internal id, verified directory, exact leaf path, short display label, format of study, search words.
type Picked = readonly [
  string,
  FolderKey,
  string,
  string,
  Exclude<Category, '目录' | '网课' | '检索' | '教材'>,
  string?,
];
const selected: Picked[] = [
  ['lin-review', 'linear', '期末复习知识点.pptx', '线性代数 A 期末知识点', '笔记', '复习整理'],
  ['lin-rank', 'linear', '4.2 矩阵的秩.pptx', '矩阵的秩', '讲义', '线性相关 初等变换'],
  ['lin-eigen', 'linear', '7.1 特征值与特征向量.pptx', '特征值与特征向量', '讲义'],
  ['lin-det', 'linear', '2.3 行列式的计算.pptx', '行列式的计算', '讲义', '行列式计算'],
  ['lin-vec', 'linear', '1.2向量与分块矩阵.pptx', '向量与分块矩阵', '讲义'],
  ['lin-element', 'linear', '1.3 初等变换与初等阵.pptx', '初等变换与初等阵', '讲义'],
  [
    'lin-sol',
    'linear',
    '5.2线性方程组解的性质、结构与解法.pptx',
    '线性方程组的解法与结构',
    '讲义',
    '通解',
  ],
  ['lin-space', 'linear', '6.1向量空间.pptx', '向量空间', '讲义'],
  ['lin-quad', 'linear', '8.1二次型概念及标准形.pptx', '二次型与标准形', '讲义'],
  ['lin-matlab', 'linear', '上机/MATLAB教程.pdf', '线性代数上机 · MATLAB 教程', '实验', '矩阵运算'],
  ['lin-quiz', 'linear', '线性代数前三章测试题2019.pdf', '线代前三章练习 · 2019', '习题', '测试题'],
  ['os-proc', 'os', '2017OS-第2章进程管理1.pdf', '进程管理（一）', '讲义', '进程管理1'],
  ['os-proc2', 'os', '2017OS-第2章进程管理2.pdf', '进程管理（二）', '讲义', '进程管理2'],
  ['os-deadlock', 'os', '2017OS-第3章进程调度与死锁.pdf', '进程调度与死锁', '讲义', '进程调度算法'],
  ['os-mem', 'os', '2017OS-第4章存储管理1.pdf', '存储管理（一）', '讲义', '内存管理'],
  ['os-mem2', 'os', '2017OS-第4章存储管理2.pdf', '存储管理（二）', '讲义', '内存管理'],
  ['os-dev', 'os', '2017OS-第5章设备.pdf', '设备管理', '讲义', 'IO'],
  ['os-fs', 'os', '2017OS-第6章文件管理.pdf', '文件管理', '讲义', '文件系统'],
  ['os-sum', 'osSoft', '复习课件/进程小结.ppt', '进程小结', '笔记', '进程总结'],
  ['os-layout', 'osSoft', '复习课件/文件的物理存储.ppt', '文件的物理存储', '讲义'],
  ['os-lab', 'osSoft', '复习课件/操作系统上机习题(2).doc', '操作系统上机习题', '实验', '上机 实验'],
  ['net-notes', 'net', '《计算机网络》笔记.pdf', '计算机网络笔记', '笔记', '计网笔记'],
  ['net-ip', 'netSoft', '复习课/ip地址计算.pdf', 'IP 地址计算', '习题', '子网 子网掩码 IP地址 划分'],
  ['net-words', 'netSoft', '复习课/Glossary.pdf', '计算机网络术语表', '笔记', '网络词汇 术语'],
  ['net-en', 'netSoft', '学姐资料/计算机网络中英文对照.pdf', '计网中英文对照', '笔记', '双语 术语'],
  [
    'net-ex',
    'netSoft',
    '学姐资料/计算机网络典型习题讲解（完整版）.ppt',
    '计算机网络典型习题讲解',
    '习题',
  ],
  ['net-rev', 'netSoft', '学姐资料/计算机网络复习提纲.ppt', '计算机网络复习提纲', '笔记'],
  [
    'calc-review',
    'calculus',
    '高数上重修班习题课笔记.pdf',
    '高数上习题课笔记 · 重修班',
    '笔记',
    '高等数学上',
  ],
  ['calc-lab', 'calculus', '高等数学第二次上机.ppt', '高等数学第二次上机', '实验'],
  ['lab-polar', 'lab', '实验要求/光的偏振实验预习要求.docx', '光的偏振预习要求', '实验', '偏振光'],
  ['lab-doppler', 'lab', '实验讲义/实验17+多普勒效应实验讲义.pdf', '多普勒效应实验讲义', '实验'],
  [
    'lab-ml',
    'lab',
    '实验要求/2018迈克耳逊实验预习要求.pdf',
    '迈克耳逊实验预习 · 2018',
    '实验',
    '迈克尔逊 干涉',
  ],
  ['lab-spec', 'lab', '实验要求/自己打印课堂提交报告_分光计实验预习要求.pdf', '分光计实验预习', '实验'],
  ['db-intro', 'db', '第1章 数据库系统概论.pdf', '数据库系统概论', '讲义'],
  ['db-sql', 'db', '第3章 关系数据库标准语言SQL.ppt.pdf', '关系数据库标准语言 SQL', '讲义', '查询语言'],
  ['db-integrity', 'db', '第5章 数据库完整性.ppt.pdf', '数据库完整性', '讲义', '约束'],
  ['db-rel', 'db', '第6章 关系数据理论.ppt.pdf', '关系数据理论', '讲义', '关系模型'],
  ['db-q', 'db', '第9章 关系系统及其查询优化.ppt.pdf', '关系系统与查询优化', '讲义'],
  ['db-recovery', 'db', '第10章  数据库恢复技术.ppt.pdf', '数据库恢复技术', '讲义'],
  ['db-txn', 'db', '第11章 并发控制.ppt.pdf', '数据库并发控制', '讲义', '事务'],
  ['algo-1', 'algo', '算法分析与设计第一章.ppt', '算法分析与设计 · 第 1 章', '讲义'],
  ['algo-2', 'algo', '算法分析与设计第二章.ppt', '算法分析与设计 · 第 2 章', '讲义'],
  [
    'algo-4',
    'algo',
    '计算机算法设计与分析（第4版）/第4章.ppt',
    '计算机算法设计与分析 · 第 4 章',
    '讲义',
    '第4版',
  ],
  ['oop-notes', 'oop', '《面向对象程序设计》笔记.pdf', '面向对象程序设计笔记', '笔记'],
  ['cg-intro', 'graphics', '第1章 计算机图形学概述.pdf', '图形学概述', '讲义'],
  ['cg-gen', 'graphics', '第2章 基本图形生成算法(Ⅰ).pdf', '基本图形生成算法（一）', '讲义'],
  ['cg-2d', 'graphics', 'chap6二维变换及二维观察.pdf', '二维变换与观察', '讲义'],
  ['cg-3d', 'graphics', 'chap7三维变换及三维观察.pdf', '三维变换与观察', '讲义'],
  ['se-req', 'engineering', 'C需求分析.ppt.pdf', '需求分析', '讲义'],
  ['se-uml', 'engineering', 'I11 UML.ppt.pdf', 'UML 建模', '讲义', '统一建模语言'],
  ['se-testing', 'engineering', 'J软件测试.ppt.pdf', '软件测试', '讲义'],
  ['se-project', 'engineering', 'K项目管理.pdf', '项目管理', '讲义'],
  ['se-design', 'engineering', 'D总体设计.ppt.pdf', '软件总体设计', '讲义'],
  ['his-notes', 'history', '《中国近现代史纲要》复习资料.doc', '史纲复习资料', '笔记'],
  ['econ-demand', 'economics', '第2章 供需理论.pptx', '供需理论', '讲义', '供求'],
  ['econ-cost', 'economics', '第5章 成本论.pptx', '成本论', '讲义'],
  ['econ-inflation', 'economics', '第9章 失业和通货膨胀.pptx', '失业和通货膨胀', '讲义'],
  ['nutri-food', 'nutrition', '第11章 食品安全与食品技术.doc', '食品安全与食品技术 · 2017', '讲义'],
  ['op-intro', 'optim', '课件课本/chapter1.pdf', '优化方法 · 第 1 章', '讲义'],
  ['analog-amp', 'analog', '模电修改/第15章  基本放大电路.pptx', '基本放大电路', '讲义', '放大器'],
  ['analog-osc', 'analog', '模电修改/第17章 正弦波振荡电路.ppt', '正弦波振荡电路', '讲义'],
  [
    'matrix-power',
    'matrix',
    '课件/计算方法-第4章-4.3 计算特征值的幂法.pdf',
    '计算特征值的幂法',
    '讲义',
    '幂迭代',
  ],
  ['matrix-conj', 'matrix', '课件/计算方法-第4章-4.5 共轭梯度法.pdf', '共轭梯度法', '讲义'],
];

// GitHub pages only. A path never comes from navigation, a student, or a content update.
function githubPage(repo: Repo, location: string, folder: boolean) {
  const { slug, branch } = repositories[repo];
  const parts = location.split('/');
  if (parts.some((v) => !v || v === '.' || v === '..' || /[?#%\\\u0000-\u001f]/u.test(v)))
    throw new Error('课程资料路径无效');
  if (!folder && !/\.(pdf|pptx?|docx?)$/i.test(location)) throw new Error('未审核的文件格式');
  return (
    'https://github.com/' +
    slug +
    '/' +
    (folder ? 'tree' : 'blob') +
    '/' +
    branch +
    '/' +
    parts.map(encodeURIComponent).join('/')
  );
}
function dirId(key: FolderKey) {
  return 'dir-' + key.toLowerCase();
}
const directories = (Object.keys(folders) as FolderKey[]).map((key): Material => {
  const [subject, repository, location, note] = folders[key];
  return {
    id: dirId(key),
    subject,
    repository,
    location,
    channel: '社区',
    category: '目录',
    title: location + ' · ' + repositories[repository].title,
    provider: repositories[repository].title,
    note,
    keywords: '课程目录 资料库 GitHub 历史资料',
    url: githubPage(repository, location, true),
  };
});
const files = selected.map(([id, key, name, title, category, keywords = '']): Material => {
  const [subject, repository, folder] = folders[key];
  const location = folder + '/' + name;
  return {
    id,
    subject,
    repository,
    location,
    title,
    category,
    channel: '社区',
    folderId: dirId(key),
    format: name.split('.').pop()?.toUpperCase(),
    provider: repositories[repository].title,
    keywords: 'GitHub ' + keywords,
    note: '来自「' + folder + '」的历史资料。请对照任课教师公布的章节、教材和年份。',
    url: githubPage(repository, location, false),
  };
});
export const community: readonly Material[] = [...directories, ...files];
