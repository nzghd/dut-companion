import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';
import assert from 'node:assert/strict';
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const { courses } = read('packages/content/dut-campus.seed.json');
const cards = read('apps/mobile/src/materials/cards.json');
const dir = 'apps/mobile/assets/cards';
fs.mkdirSync(dir, { recursive: true });
const temp = '.work/tmp/pdfs';
fs.mkdirSync(temp, { recursive: true });
const bin = process.env.PDFTOPPM || 'pdftoppm';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || undefined,
  headless: true,
});
const index = {};
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 880 } });
  await page.emulateMedia({ media: 'print' });
  for (const [number, course] of courses.entries()) {
    const { id, title } = course;
    const card = cards[id];
    assert.ok(
      card && ['concept', 'question', 'answer', 'self', 'check'].every((key) => card[key]?.length > 5),
    );
    const { tag, topic, concept, question, answer, self, check } = Object.fromEntries(
      Object.entries(card).map(([k, v]) => [k, escape(v)]),
    );
    const num = String(number + 1).padStart(2, '0');
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escape(title)} · ${topic}</title><style>
  @page{size:600px 880px;margin:0}
  *{box-sizing:border-box;margin:0;padding:0}body{font-family:"Noto Sans SC","Source Han Sans SC","PingFang SC",sans-serif;width:600px;color:#151e31;-webkit-print-color-adjust:exact;font-size:18px;line-height:1.65}
  main{width:600px;height:880px;padding:33px 38px 28px;position:relative}
  header,footer{display:flex;align-items:center;justify-content:space-between}
  header{color:#0b57bb;padding-bottom:14px;border-bottom:2px solid #1d2c42;font-weight:600;font-size:16px}
  .topic{color:#51667b;font-size:16px;margin-top:15px}
  h1{font-size:29px;font-weight:700;letter-spacing:-.5px;line-height:1.4;margin:4px 0 14px}
  section{margin:16px 0 0}h2{color:#125cba;font-size:17px;margin-bottom:4px;letter-spacing:.25px}
  .problem{border-radius:14px;background:#eef4fc;padding:14px 20px}
  .solution{padding:0 2px}b{font-weight:600}
  .self{padding-top:13px;border-top:1px solid #d2dce7}
  .check{margin-top:11px;color:#3b5168;font-size:16px}
  footer{position:absolute;bottom:26px;left:38px;right:38px;padding-top:13px;border-top:1px solid #bdcbd8;color:#51667b;font-size:14px}
  </style></head><body><main>
  <header><span>大工同行　/　原创复习卡</span><span>${num}　${escape(title)}</span></header>
  <p class="topic">${tag}</p><h1>${topic}</h1><p>${concept}</p>
  <section class="problem"><h2>试一试</h2><p>${question}</p></section>
  <section class="solution"><h2>解题思路</h2><p>${answer}</p></section>
  <section class="self"><h2>自测</h2><p>${self}</p><p class="check"><b>核对答案　</b>${check}</p></section>
  <footer><span>团队学习笔记，不代表大工教学大纲</span><span>第 1 版　·　可个人分享</span></footer>
  </main></body></html>`;
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    const space = await page.evaluate(
      () =>
        document.querySelector('footer').getBoundingClientRect().top -
        document.querySelector('.self').getBoundingClientRect().bottom,
    );
    assert.ok(space > 14, id + ' content overflows ' + space);
    const out = path.join(dir, id + '.pdf');
    const data = await page.pdf({
      path: out,
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
    });
    const pdf = await PDFDocument.load(data);
    assert.equal(pdf.getPageCount(), 1);
    assert.ok(data.length > 10000);
    // Verify the actual PDF with an independent renderer. Only this rendition is used as the static fallback.
    execFileSync(bin, ['-png', '-singlefile', '-scale-to', '1540', out, path.join(dir, id)], {
      windowsHide: true,
    });
    index[id] = data.toString('base64');
    console.log(id, title, '1 page', data.length, 'bytes; footer clearance', Math.round(space), 'px');
  }
  fs.writeFileSync('apps/mobile/src/materials/files.json', JSON.stringify(index) + '\n');
} finally {
  await browser.close();
}
