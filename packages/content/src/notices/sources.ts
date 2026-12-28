// School and campus directories are reviewed by hand. Never take a fetch destination from a remote feed.
export const topics = [
  '教务考试',
  '竞赛科研',
  '奖助评优',
  '升学交流',
  '实习就业',
  '活动讲座',
  '校园服务',
  '综合通知',
] as const;
export type Topic = (typeof topics)[number];
export type Area = '全校' | '凌水' | '开发区' | '盘锦';
export interface Source {
  id: string;
  host: string;
  name: string;
  section: string;
  url: string;
  area: Area;
  faculty: boolean;
  topic: Topic;
}
const sources: Source[] = [];
const site = (host: string) => 'https://' + host + '.dlut.edu.cn/';
function channel(
  host: string,
  name: string,
  path: string,
  section = '通知公告',
  topic: Topic = '综合通知',
  area: Area = '全校',
  faculty = false,
  key = '',
) {
  sources.push({ id: host + key, host, name, section, url: site(host) + path, area, faculty, topic });
}
channel('www', '学校官网', 'tzgg.htm');
channel('teach', '教务处', '', '本科教学', '教务考试');
channel('xsc', '学生处', 'index/tzgg.htm');
channel('ssc', '学生服务中心', 'gzdt/xszzdt.htm', '学生资助', '奖助评优');
channel('ssc', '学生服务中心', 'bkszz.htm', '本科生资助', '奖助评优', '全校', false, '-aid');
channel('ssc', '学生服务中心', 'xsjy/zptz.htm', '招聘通知', '实习就业', '全校', false, '-jobs');
channel('ssc', '学生服务中心', 'gzdt/xsjydt.htm', '就业动态', '实习就业', '全校', false, '-career');
channel('ssc', '学生服务中心', 'index/xshd.htm', '学生活动', '活动讲座', '全校', false, '-events');
channel('gs', '研究生院', 'yjszs.htm', '研究生招生', '升学交流');
channel(
  'gs',
  '研究生院',
  'yjspy/pygcguan_li/zytz.htm',
  '研究生培养',
  '教务考试',
  '全校',
  false,
  '-training',
);
channel('gs', '研究生院', 'zytz/yjsyzhb.htm', '综合办', '综合通知', '全校', false, '-office');
channel('chuangxin', '创新创业学院', 'jszl/jszl.htm', '竞赛专栏', '竞赛科研');
channel('chuangxin', '创新创业学院', 'zytz/zytz.htm', '重要通知', '竞赛科研', '全校', false, '-notice');
channel('chuangxin', '创新创业学院', 'hdyg/hdyg.htm', '活动预告', '活动讲座', '全校', false, '-events');
channel('lib', '图书馆', 'xw/tzgg.htm', '通知公告', '校园服务');
channel('its', '网络与信息化中心', 'index/zxtz.htm', '中心通知', '校园服务');
channel('dutdice', '国际合作与交流处', 'tzgg/xstong_zhi.htm', '学生通知', '升学交流');
channel('yx', '迎新网', 'index/bksbd.htm', '本科报到', '校园服务');
channel('yx', '迎新网', 'index/yjsbd.htm', '研究生报到', '校园服务', '全校', false, '-graduates');
channel('office', '学校党政办公室', 'tzgg/xntz.htm', '校内通知');
channel('scidep', '科学技术研究院', 'zytz.htm', '重要通知', '竞赛科研');
channel('gach', '保卫处', 'tzgg.htm', '通知公告', '校园服务');
channel('houqin', '后勤处', 'tzgg.htm', '通知公告', '校园服务');
channel('tycgzx', '文体场馆中心', 'tzgg/tzgg.htm', '场馆公告', '校园服务');
channel('xszx', '校园管理与修缮中心', 'tzgg.htm', '通知公告', '校园服务');
channel('dangan', '档案馆', 'gzdt/dagtz.htm', '档案馆通知', '校园服务');
channel('jxyxbzzx', '教学运行保障中心', 'tzgg/zxq.htm', '主校区', '教务考试', '凌水');
channel(
  'jxyxbzzx',
  '教学运行保障中心',
  'tzgg/kfqxq.htm',
  '开发区校区',
  '教务考试',
  '开发区',
  false,
  '-dev',
);
channel('panjin', '盘锦校区管委会', 'tzgg.htm', '校区通知', '综合通知', '盘锦');
channel('pjteach', '盘锦教学与科研工作部', 'index/zytg.htm', '重要通告', '教务考试', '盘锦');
channel('kfqxqzhb', '开发区校区综合办公室', 'tzgg.htm', '校区通知', '综合通知', '开发区');
channel('ctc', '计算机基础教学中心', 'index/ggtz.htm', '公告通知', '教务考试');
channel('xinli', '心理健康教育与咨询中心', 'xwtz/tzgg.htm', '通知公告', '校园服务');
channel('zcglc', '资产与实验室管理处', 'dtxx/tzgg.htm');
channel('xkb', '学科建设办公室', 'zytz/zytz.htm');
channel('ctfd', '教师发展中心', 'tzgg/tzgg.htm');
channel('gjzgb', '高等教育综合改革办公室', 'dttz/tzgg.htm');
channel('gonghui', '校工会', 'tzgg.htm');
channel('iac', '分析测试中心', 'xwtz/tzgg.htm');
channel('perdep', '人力资源处', 'tzgg/tzgg.htm');
channel('shineikfb', '市内校区开发与管理委员会办公室', 'tzgg/tzgg.htm');
channel('techdep', '科技园管理委员会办公室', 'index/zytz.htm');
channel('ltgl', '离退休工作处', 'gzdt1/tzgg.htm');
channel('iest', '能源研究院', 'index/gdgg.htm');
channel('huanghailab', '黄海实验室', 'xwgg/tzgg1.htm');
channel('nbidut', '宁波研究院', 'dtxx/ggtz.htm');
channel('inv', '产业投资有限公司', 'xwzx/zytz.htm');
function school(
  host: string,
  name: string,
  path: string,
  area: Area = '凌水',
  section = '学院通知',
  topic: Topic = '综合通知',
  suffix = '',
) {
  channel(host, name, path, section, topic, area, true, suffix);
}
school('futureschool', '未来技术学院', 'index/tzgg.htm');
school('futureschool', '未来技术学院', 'rcpy/jxxx.htm', '凌水', '教学信息', '教务考试', '-edu');
school('aihub', '人工智能学院', 'index/tzgg.htm');
school('math', '数学科学学院', 'index/tzgg1.htm');
school('math', '数学科学学院', 'bksjy/tzgg.htm', '凌水', '本科通知', '教务考试', '-ug');
school('math', '数学科学学院', 'yjsjy/tzgg.htm', '凌水', '研究生通知', '教务考试', '-grad');
school('math', '数学科学学院', 'szjy/tzgg.htm', '凌水', '学生工作', '综合通知', '-student');
school('cs', '计算机科学与技术学院', 'zxzx/xytz.htm');
school('cs', '计算机科学与技术学院', 'bksgz/gsgg.htm', '凌水', '本科公示', '综合通知', '-ug');
school('cs', '计算机科学与技术学院', 'yjsgz/gsgg.htm', '凌水', '研究生公示', '综合通知', '-grad');
school('ss', '软件学院', 'xytz/xytz.htm', '开发区', '学院通知', '综合通知', '-notice');
school('ss', '软件学院', 'xsgz/tzgg.htm', '开发区', '学生工作');
school('ss', '软件学院', 'rcpy/bkspy/bkstz.htm', '开发区', '本科通知', '教务考试', '-ug');
school('ss', '软件学院', 'rcpy/yjspy/yjstz.htm', '开发区', '研究生通知', '教务考试', '-grad');
school('drise', '中日国际软件学院', 'ywgg/xytz.htm', '开发区');
school('ic', '集成电路学院', 'xytz.htm', '开发区');
school('dli', '莱斯特国际学院', 'jyjx/tzgs.htm', '盘锦', '教学信息', '教务考试', '-edu');
school('dli', '莱斯特国际学院', 'xsgz/tzgs.htm', '盘锦');
school('hyxy', '化工海洋与生命学院', 'tzgg/xgtz.htm', '盘锦');
school('business', '商学院', 'tzgg.htm', '盘锦', '学院通知', '综合通知', '-notice');
school('business', '商学院', 'xsgz/xgtz.htm', '盘锦');
school('fldpj', '公共基础学院', 'jxgl/jxxx.htm', '盘锦', '教学信息', '教务考试');
school('dqise', '昆士兰科技国际工学院', 'xsgz/tzgs.htm', '盘锦');
school('chemeng', '化工学院', 'ywtz/ywtz.htm');
school('est', '环境学院', 'xsgz/tzgg.htm');
school('biotech', '生物工程学院', 'xsgz/tzgg.htm');
school('me', '机械工程学院', 'rcpy/bksjyjx/tzgg.htm', '凌水', '本科通知', '教务考试');
school('mse', '材料科学与工程学院', 'index/tzgg.htm');
school('power', '能源与动力学院', 'xyzx/tzgg.htm');
school('ee', '电气工程学院', 'jyjx/bksjx/tzgg.htm', '凌水', '本科通知', '教务考试');
school('ice', '信息与通信工程学院', 'xwgg/tzgg.htm');
school('scse', '控制科学与工程学院', 'index/tzgg.htm');
school('sche', '建设工程学院', 'rcpy/bkssxzzjyygl/xgtz.htm');
school('lihang', '力学与航空航天学院', 'xbdt/xytz.htm');
school('naoe', '船舶工程学院', 'xsgz/hdtz.htm', '凌水', '活动通知', '活动讲座');
school('med', '医学部', 'tzgg.htm');
school('bme', '生物医学工程学院', 'yxgg/tzgg.htm');
school('sbms', '基础医学院', 'zxzx/xytz.htm');
school('sps', '药学院', 'zxzx/xytz.htm');
school('scm', '临床医学院', 'zxzx/xytz.htm');
school('iime', '医工交叉研究院', 'tzgg1/xsjl.htm', '凌水', '学术交流', '活动讲座');
school('sem', '经济管理学院', 'bks/tzgg/tzgg.htm', '凌水', '本科通知', '教务考试');
school('aaschool', '建筑与艺术学院', 'tzgg/tzgg.htm');
school('marx', '马克思主义学院', 'zytz/zytz.htm');
school('fld', '外国语学院', 'tzygg/xytz.htm');
school('physics', '物理学院', 'bkspy/jxtz.htm', '凌水', '教学通知', '教务考试');
school('oeis', '光电工程与仪器科学学院', 'zxzx/xytz.htm');
school('chem', '化学学院', 'xwtong_zhi/tzgg.htm');
school('fhss', '人文学院', 'zxzx/xytz.htm');
school('spap', '公共管理学院', 'dhl/ggtz.htm');
school('gdjyyjzx', '高等教育研究院', 'tzgg/tzgg.htm');
school('kh', '体育与健康学院', 'index/zytz.htm');
school('sie', '国际教育学院', 'English/Alumni/Latest_News/Notice.htm', '凌水', '国际生公告');
school('dbji', '白俄罗斯国立大学联合学院', 'bkspy/ggtz1.htm', '凌水', '本科通知', '教务考试');
school('ce', '远程与继续教育学院', 'xygg/jxgg.htm', '凌水', '教学公告', '教务考试');
school('ngce', '国家卓越工程师学院', 'rcpy/tzgg.htm');
school('dgc', '大工书院', 'index/tzgg.htm');
school('ip', '知识产权学院', 'tzgg/tzgg.htm');
export const channels: readonly Source[] = sources;
export const registry = new Map(channels.map((s) => [s.id, s]));
export const byHost = new Map(channels.map((s) => [s.host, s.name]));
export const directory = [
  ['job', '就业信息网', '动态列表，请到原站查询'],
  ['tuanwei', '校团委', '栏目有访问限制'],
  ['cw', '财务处', '栏目有访问限制'],
  ['ac', '会计核算中心', '未取得公开列表'],
  ['zs', '本科招生网', '动态页面，请到原站查询'],
  ['zuzhibu', '党委组织部', '栏目有访问限制'],
  ['xcb', '党委宣传部', '未取得公开列表'],
  ['tzb', '党委统战部', '栏目有访问限制'],
  ['jjw', '纪检监察机构、巡视办公室', '原站查阅'],
  ['jgdw', '机关党委', '栏目有访问限制'],
  ['bmb', '保密工作办公室', '原站查阅'],
  ['xygzc', '国内合作与联络处', '原站查阅'],
  ['sjc', '审计处', '需在校方页面登录'],
  ['jjc', '基建处', '栏目有访问限制'],
  ['cgbmis', '采购与招标中心', '原站查阅'],
].map(([host, name, reason]) => ({
  host,
  name,
  url: host === 'cgbmis' ? site(host) + 'sfw_cms/e?page=cms.index' : site(host),
  reason,
}));
export const publicRoot = 'https://www.dlut.edu.cn/xxgk/zzjg.htm';
export const coreIds = [
  'www',
  'teach',
  'xsc',
  'ssc',
  'ssc-aid',
  'gs',
  'chuangxin',
  'lib',
  'its',
  'dutdice',
  'chuangxin-notice',
  'ssc-career',
  'ssc-jobs',
];
