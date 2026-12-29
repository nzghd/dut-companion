import assert from 'node:assert/strict';
import { chromium, webkit, firefox } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = 'artifacts/ai-tutor/';
mkdirSync(out + 'screens', { recursive: true });
const results = [];
for (const [engine, width, height] of [
  ['chromium', 1280, 900],
  ['webkit', 390, 844],
  ['firefox', 810, 1080],
]) {
  const browser = await { chromium, webkit, firefox }[engine].launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, locale: 'zh-CN' });
    page.setDefaultTimeout(14000);
    const capture = async (name) => {
      await page.waitForTimeout(220);
      const suffix = engine === 'chromium' ? '' : '-' + engine;
      await page.screenshot({ path: out + 'screens/' + name + suffix + '.png' });
    };
    const errors = [];
    let network = 0;
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (route) => {
      network++;
      return route.abort();
    });
    await page.context().setOffline(true);
    await page.goto(pathToFileURL('artifacts/cross-platform/大工同行_离线体验.html').href);
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
    const see = (text) =>
      page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor();
    await click('跳过，直接进入');
    await page.getByTestId('tab-Library').click();
    await click('练习室');
    await click('AI 辅导设置');
    await see('当前是离线预览');
    assert.equal(await page.getByLabel('API 密钥', { exact: true }).count(), 0);
    await capture('offline');
    await click('返回');
    const studyFile = async (name, action = '选择本机文件') => {
      await click(action === '从相册选择' ? '拍照或选图' : '导入课件或文档');
      const selected = page.waitForEvent('filechooser');
      await click(action);
      await (await selected).setFiles(out + '示例资料/' + name);
      await page.getByTestId('study-sections').waitFor({ timeout: 55000 });
    };
    await studyFile('生产节拍.pptx');
    await see('第 1 张幻灯片');
    await page.getByTestId('study-block-2').click();
    await click('下一页');
    await page.getByTestId('study-block-4').click();
    await page.getByTestId('study-next').click();
    await click('开始学习');
    await see('此离线版只在本机学习');
    assert.equal(await page.getByRole('button', { name: '请 AI 辅导', exact: true }).count(), 0);
    assert.equal(await page.getByLabel('API 密钥', { exact: true }).count(), 0);
    await capture('study-offline');
    await click('遮住原文回忆');
    await page.getByLabel('我的理解', { exact: true }).fill('找出比较慢的工位。');
    await click('看原文核对');
    await see('逐句对照原文');
    await click('清空本次学习');
    await studyFile('生产节拍.docx');
    await see('生产节拍由耗时最长的工位决定');
    await click('清空本次学习');
    await studyFile('生产节拍.pdf');
    await see('第 1 页');
    await click('下一页');
    await see('决定生产节拍');
    await click('清空本次学习');
    await studyFile('课堂作业.png', '从相册选择');
    await see('识别可能有误');
    await see('四分钟');
    await see('六分钟');
    await click('清空本次学习');
    await click('用自己的题练');
    const own = (label) => page.getByLabel(label, { exact: true }).filter({ visible: true }).first();
    await own('题目').fill('展览只采访了志愿者。能代表所有观众的意见吗？');
    await click('添加参考解析（选填）');
    await own('参考解析').fill('只收集了志愿者的意见。\n还需要听取其他观众的意见。');
    await click('开始练习');
    await see('离线预览仅支持本地练习');
    assert.equal(await page.getByRole('button', { name: '请 AI 辅导', exact: true }).count(), 0);
    assert.equal(await own('API 密钥').count(), 0);
    await own('我的作答').fill('志愿者是观众。\n可以代表全部。');
    await click('检查这一步');
    await see('先核对前两步');
    await click('分步对照');
    await own('我的预测').fill('先看看问过谁。');
    await click('看这一步');
    assert.equal(await page.getByTestId('comparison-step').innerText(), '只收集了志愿者的意见。');
    await page
      .getByTestId('comparison-step')
      .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await capture('universal-desktop');
    await click('从这步改');
    await own('我的作答').fill('不能保证代表所有人。');
    await own('为什么这样改').fill('受访者范围有限。');
    assert.equal(await own('我的作答').inputValue(), '不能保证代表所有人。');
    assert.equal(await own('为什么这样改').inputValue(), '受访者范围有限。');
    await click('检查改答');
    const prompt = page.getByTestId('scratch-practice').getByTestId('local-prompt');
    await prompt.waitFor({ state: 'visible' });
    assert.match(await prompt.innerText(), /换一个条件/);
    await capture('own-revision');
    await click('改个条件自测');
    await own('自测题目').fill('问卷改成了随机抽样，还需要核实什么？');
    await click('开始自测');
    assert.equal(await own('我的作答').inputValue(), '');
    await click('清空并退出');
    await page.getByLabel('搜索练习', { exact: true }).fill('计网 IP');
    await page.getByTestId('link-study:practice-ip').click();
    const field = page.getByLabel('我的作答', { exact: true });
    await field.fill('64个地址，可以接64台主机');
    await click('检查这一步');
    await see('首地址和末地址');
    await capture('desktop');
    await field.fill('去掉网络地址和广播地址，剩62个');
    await click('检查改答');
    await see('可用范围从哪到哪');
    await click('继续做自测');
    assert.equal(await field.inputValue(), '');
    await field.fill('广播地址192.0.2.159，可用30个');
    await click('检查这一步');
    await see('广播地址和可用数都相符');
    await click('做一道变式');
    await see('203.0.113.46/28');
    await field.fill('不可分配，广播地址203.0.113.47，可用14个');
    await click('检查这一步');
    await see('广播地址和可用数都相符');
    await click('查看变式解析');
    await see('主机位 4 位');
    await page.reload();
    await page.getByTestId('home-scroll').waitFor();
    assert.equal(network, 0);
    assert.deepEqual(errors, []);
    results.push({
      engine,
      version: browser.version(),
      width,
      height,
      network,
      errors,
      revision: true,
      study: ['pptx', 'docx', 'pdf', 'image', 'recall'],
    });
    console.log(
      'PASS ' +
        engine +
        ' ' +
        width +
        ' × ' +
        height +
        ' 单文件断网，跨页资料、图片识别、回忆、自带题和解析、改答、自测、变式和刷新。HTTP(S) 请求为零。',
    );
  } finally {
    await browser.close();
  }
}
writeFileSync(
  out + 'file.json',
  JSON.stringify(
    {
      offline: true,
      network: results.reduce((a, x) => a + x.network, 0),
      results,
      checked: [
        '无密钥输入',
        '断网读 PPTX、DOCX、PDF 和印刷体图片',
        '跨页选段、遮住回忆和核对，无联网 AI 入口',
        '自带题无联网入口',
        '自带题分步预测与对照',
        '自带题改答理由、自测隔离和退出',
        '例题首错',
        '改答',
        '/27 自测',
        '/28 变式独立作答与解析',
        '刷新返回首页',
      ],
    },
    null,
    2,
  ) + '\n',
);
