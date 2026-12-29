import { openUI } from './ui-kit.mjs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import assert from 'node:assert/strict';
const { page, ctx, shot, click, tap, btn, see, state, note, finish } = await openUI(
  process.env.STAGE || 'contests-v11',
  {
    width: 360,
    height: 800,
    at: '2026-12-28T02:00:00.000Z',
    dark: process.env.DUT_DARK === '1',
    scale: process.env.DUT_DARK === '1' ? 1.2 : 1,
  },
);
const external = [];
page.on('request', (req) => {
  const url = new URL(req.url());
  if (/^https?:$/.test(url.protocol) && url.hostname !== '127.0.0.1') external.push(url.hostname);
});
page.setDefaultTimeout(12000);
const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const fill = (label, value) => field(label).fill(value);

async function checkCampusOnly() {
  await see('美赛大工报名通知');
  await see('已匹配校方通知，暂无其他赛题');
  assert.equal(await page.locator('[data-testid^="race-"]:visible').count(), 0);
  assert.equal(await page.getByText('未找到匹配的赛题').count(), 0);
}

async function pick(buffer) {
  const event = page.waitForEvent('filechooser');
  await click('选择 PDF');
  await (await event).setFiles({ name: 'campus-sample.pdf', mimeType: 'application/pdf', buffer });
}
async function checkWidth() {
  const overflow = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role=button]'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.top < 0 || r.bottom > innerHeight) return false;
        for (let n = el.parentElement; n; n = n.parentElement)
          if (getComputedStyle(n).overflowX === 'auto' || getComputedStyle(n).overflowX === 'scroll')
            return false;
        return r.left < -1 || r.right > innerWidth + 1;
      })
      .map((el) => el.getAttribute('aria-label')),
  );
  assert.deepEqual(overflow, []);
}
let error;
try {
  await click('凌水');
  await click('学院与入学年级');
  await click('数学科学学院');
  await fill('入学年级（选填）', '2024');
  await click('开始使用');
  await click('找比赛');
  await see('赛事库 · 274');
  await see('全库 26 条报名候选');
  await ctx.setOffline(true);
  await shot('01-browse');
  await checkWidth();
  await click('校方赛事通知');
  await see('报名截止 2027-01-08 12:00');
  await see('校区和年级相符');
  await click('安排复核');
  assert.equal(await field('个人日期（选填）').inputValue(), '2027-01-07');
  await click('返回');
  await click('返回');
  await click('竞赛筛选');
  await click('有奖金');
  await click('已核验');
  await click('报名候选');
  await fill('我的兴趣（仅本机）', 'CAD2BIM、计算机视觉');
  await click('方向');
  await click('应用筛选');
  await fill('比赛搜索', 'ＣＡＤ２ＢＩＭ 天池');
  await see('赛事库 · 1');
  await shot('02-filter');
  await tap('race-tianchi-532538');
  await see('¥50,000');
  await see('上榜 257 队');
  await see('共享 ¥100,000');
  await see('旧排名');
  await click('赛事主页');
  await see('当前离线');
  await tap('favorite');
  await click('加入计划');
  await see('保存修改');
  await see('返回来源详情');
  assert.equal(await field('个人日期（选填）').inputValue(), '2027-02-15');
  await shot('03-task');
  await click('返回');
  await click('查看计划');
  await click('返回');
  assert.equal((await state()).tasks.length, 1);
  await click('返回');
  await click('清除筛选');
  note('校内报名时间、条件筛选、全角搜索、核验奖金、旧榜单、离线外链、收藏、去重和计划来源通过。');
  await click('按 PDF 找比赛');
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage().drawText('Competition list\nMCM/ICM', { font, size: 14, x: 40, y: 740 });
  await pick(Buffer.from(await pdf.save()));
  await see('候选记录');
  await click('推免');
  await fill('目录名称', '示例 A');
  await click('保存并找比赛');
  await checkCampusOnly();
  await click('管理我的竞赛目录');
  const saved = (await state()).competitions;
  await pick(Buffer.from(await pdf.save()));
  await see('候选记录');
  await click('推免');
  await fill('目录名称', '示例 A');
  await click('保存并找比赛');
  await checkCampusOnly();
  assert.deepEqual((await state()).competitions, saved);
  await click('管理我的竞赛目录');
  await pick(Buffer.from('invalid'));
  await see('不像 PDF');
  assert.deepEqual((await state()).competitions, saved);
  await click('粘贴赛事名单');
  await fill('每行一个比赛名称', '高水平论文期刊目录\n期刊名称\nIEEE Transactions');
  await click('识别名单');
  await see('这是期刊目录');
  await fill(
    '每行一个比赛名称',
    '2024级奖学金竞赛目录\n1. 华为 ICT 大赛 B\n2. 全球校园人工智能算法精英大赛 A\n3. 全国大学生数学建模竞赛\n4. 校园科普海报创意赛',
  );
  await click('识别名单');
  await see('候选记录');
  await fill('目录名称', '示例 A');
  await click('推免');
  await click('保存并找比赛');
  await see('已有同名目录');
  assert.deepEqual((await state()).competitions, saved);
  await click('奖学金');
  await fill('目录名称', '示例 B');
  note('同一 PDF 重复导入保留原 ID，改动后的同名目录须改名，原目录未被覆盖。');
  await click('数学科学学院');
  await click('补充');
  await fill('赛事名称', '示例比赛');
  await click('完成核对');
  await see('5 条候选记录');
  await shot('04-review');
  await checkWidth();
  await click('保存并找比赛');
  await see('赛事库 · 13');
  await see('2 个赛事');
  await see('1 条需晋级 · 12 条已截止');
  await shot('05-matched');
  await click('看全部赛事');
  await fill('比赛搜索', 'CAD2BIM');
  await see('赛事库 · 1');
  await click('管理我的竞赛目录');
  await click('按此查找');
  await see('赛事库 · 13');
  await tap('race-cannjudge-ictcompetition');
  await see('后续轮次');
  await see('赛道关联');
  assert.equal(await btn('加入计划').count(), 0);
  await shot('06-evidence');
  await checkWidth();
  await click('返回');
  await click('查看目录和校方参考');
  await fill('搜索校方赛事与目录', '数学建模');
  await click(/^展开 全国大学生数学建模竞赛/);
  await see('2026 高教社杯');
  await shot('07-school');
  await click('返回');
  await click('管理我的竞赛目录');
  await click('使用目录');
  await see('示例 A');
  await checkCampusOnly();
  await click('报名候选');
  await see('美赛大工报名通知');
  await click('7 天内截止');
  await see('美赛大工报名通知');
  await page.reload();
  await click('找比赛');
  await see('示例 A');
  const after = await state();
  assert.equal(after.competitions.lists.length, 2);
  assert.equal(after.competitions.interests, 'CAD2BIM、计算机视觉');
  assert(!JSON.stringify(after).includes('campus-sample.pdf'));
  note('断网 PDF 选择、误传拦截、奖学金名单、补充、关联、赛道证据、校方参考、切换和重启通过。');
  await click('返回');
  await tap('tab-Mine');
  await click('隐私与数据清除');
  await click('清除竞赛目录与偏好');
  await click('确认清除');
  await see('已清除竞赛目录与偏好');
  await page.reload();
  const cleaned = await state();
  assert.equal(cleaned.competitions.lists.length, 0);
  assert.equal(cleaned.competitions.interests, '');
  assert.equal(cleaned.tasks.length, 1);
  assert(cleaned.favorites.includes('contest:tianchi-532538'));
  await tap('tab-Home');
  await page.getByTestId('search-input').fill('CAD2BIM');
  await see('图模CAD');
  await tap('link-contest:tianchi-532538');
  await see('查看计划');
  assert.deepEqual(external, []);
  note('目录单独删除保留计划、收藏和全局搜索。未向外部主机发起请求。');
} catch (e) {
  error = e;
} finally {
  await finish(error);
}
