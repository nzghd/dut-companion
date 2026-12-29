// These are fixed, reviewed public pages, not new fetch domains for notice collection.
// Never add URLs supplied by the student, feed, query string or a downloaded file.
export const pages = {
  outlets: ['三层插座与座位', 'https://kfqlib.dlut.edu.cn/info/1122/2127.htm'],
  mathTalks: ['数学科学学院专题报告', 'https://math.dlut.edu.cn/kxyj/xsbg1/ztbg.htm'],
  knots: ['扭结报告原文', 'https://math.dlut.edu.cn/info/2051/109612.htm'],
  algebra: ['子代数报告原文', 'https://math.dlut.edu.cn/info/2051/109592.htm'],
  hours: ['图书馆开放时间', 'https://lib.dlut.edu.cn/gqgk/kfsj.htm'],
  study: ['开发区五层使用办法', 'https://kfqlib.dlut.edu.cn/info/1122/2477.htm'],
  studyPolicy: ['共享空间设施说明', 'https://jxyxbzzx.dlut.edu.cn/info/1112/3892.htm'],
  reserve: ['主校区预约说明', 'https://jxyxbzzx.dlut.edu.cn/info/1379/9053.htm'],
  bus: ['盘锦班车原文', 'https://pjxqzwb.dlut.edu.cn/info/1321/7212.htm'],
  pjTraffic: ['校区交通服务', 'https://pjxqzwb.dlut.edu.cn/fwzn/xqfw/xqjtfw.htm'],
  pjOutbound: [
    '市政府 · 辽东湾 2 路（2020）',
    'https://www.panjin.gov.cn/html/2847/2020-11-03/content-85339.html',
  ],
  pjT1: ['市政府 · T1（2021）', 'https://www.panjin.gov.cn/html/1737/2021-12-27/content-109244.html'],
  pjPlanner: [
    '市政府 · 盘锦出行',
    'https://www.panjin.gov.cn/html/1739/2026-11-26/content-154180.html',
  ],
  rail: ['迎新网来校路线', 'https://yx.dlut.edu.cn/pjxq/jtlx.htm'],
  pj: ['盘锦校区通知', 'https://panjin.dlut.edu.cn/tzgg.htm'],
  kfq: ['开发区校区通知', 'https://kfqxqzhb.dlut.edu.cn/tzgg.htm'],
  outage: ['2026 年 11 月停电示例（已过期）', 'https://kfqxqzhb.dlut.edu.cn/info/1071/2172.htm'],
  transport: ['开发区来校路线', 'https://kfqxqzhb.dlut.edu.cn/xqgk/qwxy.htm'],
  directions: ['迎新网校区位置', 'https://yx.dlut.edu.cn/rxgl/xxdlwz.htm'],
  jobs: ['大工就业信息网', 'https://career.dlut.edu.cn/home.htm'],
  internships: ['盘锦实习招聘目录', 'https://pjcareer.dlut.edu.cn/xsfw/sxzp.htm'],
  powerDesign: ['湖南省电力设计院 · 2027 届简章', 'https://ee.dlut.edu.cn/info/1603/26524.htm'],
  design: ['建艺学院实习基地介绍', 'https://aaschool.dlut.edu.cn/info/1028/7368.htm'],
  grad: ['研究生招生', 'https://gs.dlut.edu.cn/yjszs.htm'],
  records: ['2026 调档函示例', 'https://gs.dlut.edu.cn/info/1173/50552.htm'],
  fhss: ['人文学院通知', 'https://fhss.dlut.edu.cn/zxzx/xytz.htm'],
  fhssAdmissions: ['人文学院公示', 'https://fhss.dlut.edu.cn/zxzx/xygs.htm'],
  internationalOffice: ['学生事务办公室 / Contacts', 'https://sie.dlut.edu.cn/gywm/jgsz.htm'],
  sie: ['国际生公告 / Notices', 'https://sie.dlut.edu.cn/English/Alumni/Latest_News/Notice.htm'],
  chinese: ['汉语课程 / Chinese', 'https://sie.dlut.edu.cn/info/1182/28592.htm'],
  logistics: ['后勤通知', 'https://houqin.dlut.edu.cn/tzgg.htm'],
  maintenance: ['校园管理与修缮', 'https://xszx.dlut.edu.cn/tzgg.htm'],
  aiTalks: ['人工智能学院学术交流', 'https://aihub.dlut.edu.cn/index/xsjl1.htm'],
  softwareTalks: ['软件学院学术报告', 'https://ss.dlut.edu.cn/kxyj/xsbg.htm'],
} as const;
export type PageKey = keyof typeof pages;
export function isCampusPage(url: string) {
  return Object.values(pages).some(([, reviewed]) => reviewed === url);
}
