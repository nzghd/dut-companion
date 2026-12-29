// Run with node --import tsx after exporting the local web application.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { openUI } from './ui-kit.mjs';
const { wordParts, slideParts, zip, sections } = createRequire(import.meta.url)(
  '../apps/mobile/test/study-fixture.ts',
);
const dir = 'artifacts/ai-tutor/示例资料/';
mkdirSync(dir, { recursive: true });
writeFileSync(dir + '生产节拍.pptx', zip(slideParts()));
writeFileSync(dir + '生产节拍.docx', zip(wordParts()));
writeFileSync(dir + '生产节拍.txt', sections.flat().join('\n'));
const ui = await openUI('ai-tutor-study-samples', { width: 1300, height: 520, serviceWorker: false });
try {
  const { page, ctx } = ui;
  await ctx.setOffline(true);
  await page.setContent(
    '<!doctype html><html lang="zh"><meta charset="utf-8"><style>@page{size:960px 540px;margin:0}body{margin:0;font:26px/1.7 "Microsoft YaHei",sans-serif;color:#173652}section{box-sizing:border-box;height:540px;break-after:page;padding:65px 80px}section:last-child{break-after:auto}small{color:#40669b;font-size:18px}h1{color:#0759b8;font-weight:600;font-size:40px;margin:10px 0 25px}p{margin:0 0 20px}</style>' +
      sections
        .map(
          ([title, ...lines], i) =>
            '<section><small>大工同行　 /　 合成教学示例　 /　 0' +
            (i + 1) +
            '</small><h1>' +
            title +
            '</h1>' +
            lines.map((x) => '<p>' + x + '</p>').join('') +
            '</section>',
        )
        .join('') +
      '</html>',
  );
  await page.pdf({ path: dir + '生产节拍.pdf', printBackground: true, preferCSSPageSize: true });
  await page.setContent(
    '<!doctype html><html lang="zh"><meta charset="utf-8"><style>body{color:black;margin:60px;font:48px/1.8 "Microsoft YaHei",sans-serif}</style>作业练习<br>甲工位每件用时四分钟，乙工位每件用时六分钟。<br>两工位同时加工不同工件，供料充足。<br>流水线稳定后，每隔多久能完成一件？</html>',
  );
  await page.screenshot({ path: dir + '课堂作业.png' });
} finally {
  await ui.close();
}
console.log('Generated synthetic in-app study samples. No user content.');
