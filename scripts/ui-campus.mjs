// The reference dataset is confined to Playwright's temporary profile. Production uses the existing store.
import { openUI } from './ui-kit.mjs';
import assert from 'node:assert/strict';
const width = Number(process.env.CAMPUS_WIDTH || 390);
const scale = Number(process.env.CAMPUS_SCALE || 1);
const dark = process.env.CAMPUS_DARK === '1';
const suite = process.env.STAGE || 'campus-ui/' + (dark ? 'dark-' : '') + width + '-' + scale;
const { page, id, click, tap, see, shot, note, finish, state } = await openUI(suite, {
  width,
  pixelRatio: Number(process.env.CAMPUS_DPR || 1),
  height: width === 390 ? 790 : width < 360 ? 690 : 780,
  scale,
  dark,
  at: '2026-10-26T00:00:00Z',
});
const failures = [],
  sent = [];
page.setDefaultTimeout(6500);
const field = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
async function snap(name) {
  await page.waitForTimeout(220);
  await page.evaluate(() =>
    Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => {}))),
  );
  const checks = await page.evaluate(() => {
    const seen = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !el.closest('[aria-hidden=true]');
    };
    const issues = [];
    for (const item of document.querySelectorAll('input,textarea,[role="button"],[role="checkbox"]')) {
      if (!seen(item)) continue;
      const box = item.getBoundingClientRect();
      if (box.left >= -1 && box.right <= innerWidth + 1) continue;
      let skip = false;
      for (let p = item.parentElement; p; p = p.parentElement)
        if (['scroll', 'auto'].includes(getComputedStyle(p).overflowX)) {
          skip = true;
          break;
        }
      if (!skip) issues.push(item.getAttribute('aria-label') || item.textContent.slice(0, 20));
    }
    return {
      issues,
      tabs: [...document.querySelectorAll('[data-testid^=tab-]')]
        .filter(seen)
        .map((t) => t.getAttribute('aria-pressed')),
    };
  });
  if (checks.issues.length) failures.push([name, checks.issues]);
  if (name.startsWith('A')) {
    assert.equal(checks.tabs.length, 5, name);
    assert.equal(checks.tabs.filter((x) => x === 'true').length, 1, name);
  }
  await shot(name);
  note(name + ' · ' + (checks.issues.length ? '越界 ' + checks.issues.join('，') : '布局检查通过'));
}
let failed;
try {
  await click('凌水');
  await click('开始使用');
  await id('today').waitFor();
  await page.evaluate(() => {
    const k = 'dut-companion:personal';
    const original = JSON.parse(localStorage.getItem(k));
    const tasks = ['复习计算机网络', '完成线性代数作业', '美赛组队讨论'].map((title, i) => ({
      id: 'view-sample-' + i,
      title,
      date: '2026-10-' + (26 + i),
      done: false,
      remindAt: Date.parse('2026-10-' + (26 + i) + 'T' + ['19:00', '12:00', '15:30'][i] + ':00+08:00'),
      reminderStatus: 'scheduled',
      sourceId: null,
      actionId: null,
      sourceTitle: null,
      sourceDate: null,
      origin: null,
    }));
    Object.assign(original.state, {
      profile: { campus: 'lingshui', faculty: 'software', cohort: 2024 },
      steps: [
        'start-1',
        'start-2',
        'start-3',
        'recommend-1',
        'contest-1',
        'papers-1',
        'study-1',
        'study-2',
      ],
      tasks,
      recent: ['study:net-ip'],
      favorites: ['source:portal', 'source:library', 'guide:exam', 'source:teach', 'guide:study'],
    });
    localStorage.setItem(k, JSON.stringify(original));
  });
  await page.reload();
  await id('today').waitFor();
  await see('复习计算机网络');
  await snap('A01');
  for (const [tab, num] of [
    ['Library', 2],
    ['Guides', 3],
    ['Calendar', 4],
    ['Mine', 5],
  ]) {
    await tap('tab-' + tab);
    await snap('A0' + num);
  }
  assert.equal((await state()).tasks.length, 3);
  await tap('tab-Library');
  await click('资料库');
  await see('25 个主题');
  await snap('M02');
  await click('返回');
  if (process.env.ROOT_ONLY !== '1') {
    await click('练习室');
    await click('AI 辅导设置');
    await page.route('https://**/*', async (r) => {
      sent.push(r.request().url());
      await r.abort();
    });
    await field('API 密钥').fill('not-a-real-api-key');
    await click('仅本次会话开启');
    await see('已启用');
    await field('搜索练习').fill('计网 IP');
    await tap('link-study:practice-ip');
    await click('查看例题解析');
    await see('共 62 个');
    await snap('M18');
    await field('我的作答').fill('主机位有 6 位，每块有 64 个地址。');
    await click('提示一步');
    await see('发送前确认');
    await snap('M23');
    await click('取消发送');
    assert.equal(sent.length, 0);
    await click('返回');
    await click('返回');
    await tap('tab-Home');
    // The competition board references the December index. Replay the matching day for this screen.
    await page.clock.setFixedTime(new Date('2026-12-28T02:00:00Z'));
    await page.reload();
    await id('today').waitFor();
    await click('找比赛');
    await see('赛事库 · 274');
    await see('全库 26 条报名候选');
    note('K01 在 2026-12-28 回放赛事快照。其余画面用 2026-10-26。');
    await snap('K01');
    await click('返回');
    await page.clock.setFixedTime(new Date('2026-10-26T00:00:00Z'));
    await page.reload();
    await id('today').waitFor();
    await click('新建计划');
    await field('计划名称').fill('复习计算机网络');
    await click('今天');
    await tap('reminder-toggle');
    await id('reminder-time').fill('19:00');
    await id('reminder-time').blur();
    await snap('D08');
    assert.equal(sent.length, 0);
  }
  assert.deepEqual(failures, []);
} catch (e) {
  failed = e;
}
await finish(failed);
