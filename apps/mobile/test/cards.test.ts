import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { formatFileSize, sanitizeFileName } from '../src/materials/fileLabel';
import { original, shareName, cardIds, fileSize, getCard, hasCard } from '../src/materials/model';

test('A09 · 四份打包的原创卡为可解析的单页 PDF，字节与资产一致', async () => {
  assert.deepEqual([...cardIds].sort(), ['linear', 'net', 'os', 'physics']);
  for (const id of cardIds) {
    const data = await readFile('apps/mobile/assets/cards/' + id + '.pdf');
    assert.equal(fileSize(id), data.length);
    assert.equal(original(id), data.toString('base64'));
    assert.ok(data.length > 20000);
    assert.equal((await PDFDocument.load(data)).getPageCount(), 1);
    assert.ok(getCard(id)?.check);
    assert.ok(shareName(id).endsWith('原创复习卡.pdf'));
  }
  assert.equal(hasCard('__proto__'), false);
  assert.equal(hasCard('../file'), false);
  assert.equal(hasCard('libdlut'), false);
});
test('A09 · 导出名称不能成为路径，保留中文字符边界和 PDF 扩展名', () => {
  assert.equal(sanitizeFileName('CON', '.pdf'), '_CON.pdf');
  assert.equal(sanitizeFileName('..\\笔记/一', '.pdf'), '_笔记_一.pdf');
  const long = sanitizeFileName('学📘习'.repeat(160), '.pdf');
  assert.ok(Buffer.byteLength(long) <= 255 && long.endsWith('.pdf') && !long.includes('\uFFFD'));
  assert.equal(formatFileSize(10500), '10.5 KB');
});
