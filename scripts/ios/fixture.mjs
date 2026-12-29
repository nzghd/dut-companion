import { PDFDocument, StandardFonts } from 'pdf-lib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

// A reproducible, synthetic, selectable text PDF for Files and the browser picker.
export async function sample() {
  const doc = await PDFDocument.create();
  doc.setTitle('DUT Companion - offline import test');
  doc.setAuthor('DUT Companion');
  doc.setCreator('DUT Companion tests');
  doc.setProducer('pdf-lib');
  doc.setCreationDate(new Date('2026-01-01T00:00:00Z'));
  doc.setModificationDate(new Date('2026-01-01T00:00:00Z'));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage();
  page.drawText('Competition list\nMCM/ICM', { font, size: 16, x: 40, y: 740 });
  page.drawText('Synthetic offline test only. Not an official policy.', {
    font,
    size: 11,
    x: 40,
    y: 580,
  });
  return Buffer.from(await doc.save());
}
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = 'artifacts/cross-platform/ios';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dir + '/sample-contest.pdf', await sample());
  console.log('已生成无个人数据的 PDF 测试文件 ' + dir + '/sample-contest.pdf');
}
