import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFileSize, sanitizeFileName } from '../src/materials/fileLabel';

test('共享文件名限制扩展名、路径、设备名、控制字符及 UTF-8 长度', () => {
  const pdf = (s: string) => sanitizeFileName(s, '.pdf');
  assert.equal(pdf('  …笔记.  '), '…笔记.pdf');
  assert.equal(pdf('lpt1.txt'), '_lpt1.txt.pdf');
  assert.equal(pdf('...'), '复习卡.pdf');
  assert.equal(pdf('e\u0301 #📘\u202e/'), 'é #📘__.pdf');
  assert.equal(pdf('a\uD801b'), 'a_b.pdf');
  assert.equal(pdf('x'.repeat(247) + '📘字'), 'x'.repeat(247) + '📘.pdf');
  assert.equal(pdf('x'.repeat(248) + '📘'), 'x'.repeat(248) + '.pdf');
  assert.throws(() => sanitizeFileName('标题', '../bad.pdf'));
  assert.deepEqual([0, 999, 1000, 1e6, 1e9, 1e12].map(formatFileSize), [
    '0 B',
    '999 B',
    '1.0 KB',
    '1.0 MB',
    '1.0 GB',
    '1.0 TB',
  ]);
});
