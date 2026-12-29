import test from 'node:test';
import assert from 'node:assert/strict';
import {
  material,
  evidenceFor,
  matchingPages,
  selectionError,
  selectionLimit,
  maxSelections,
  locationOf,
} from '../src/materials/tutor/study/material';
import { imageType } from '../src/materials/tutor/study/photo';
import { formatOf, readBody, readError } from '../src/materials/tutor/study/files';
import { officePages } from '../src/materials/tutor/study/office';
import { zip, slideParts, wordParts, rule, lead, example, hiddenNote, sections } from './study-fixture';

test('跨页定位使用文档页号，检索不会改动原文和勾选项', () => {
  const doc = material(
    'pdf',
    [
      { page: 52, text: '名称\n原文 A' },
      { page: 53, text: '\n' },
      { page: 54, text: '  第二个目标\n' + rule, scan: true },
    ],
    undefined,
    100,
  );
  assert.equal(doc.total, 100);
  const [block] = doc.pages[2].blocks;
  assert.equal(block.position, '第 54 页 · 第 1 段');
  assert.equal(matchingPages(doc, ' 目标 ')[0].blocks[0], block);
  assert.equal(matchingPages(doc, 'a')[0].page, 52);
  assert.equal(matchingPages(doc, '')[1].blocks.length, 0);
  assert.equal(locationOf({ block, text: '新的文字' }), '第 54 页 · 第 1 段 · 识别文字 · 已编辑');
});
test('长笔记按段而非虚构页码，超长行不断开表情、不截断公式', () => {
  const prefix = '示'.repeat(699) + '🧪' + 'T = 2π / ω';
  const notes = material('paste', [
    { page: 1, text: prefix + '\r\n' + Array.from({ length: 49 }, (_, i) => '段' + i).join('\r\n') },
  ]);
  assert.equal(notes.pages.length, 3);
  assert.equal(
    notes.pages[0].blocks
      .slice(0, 2)
      .map((b) => b.text)
      .join(''),
    prefix,
  );
  assert.equal(notes.pages[1].blocks[0].position, '第 25 段');
  assert.throws(() => material('text', [{ page: 1, text: '  \n ' }]), /empty/);
  assert.throws(() => material('text', [{ page: 1, text: 'x'.repeat(600001) }]), /dense/);
});
test('本机识别文件后缀和 UTF-8，不猜测损坏或旧格式', () => {
  assert.deepEqual(['a.PDF', 'b.Md', 'a.DOCX', 'A.pptX', 'b.JpEg', 'a.WEBP', 'k.png'].map(formatOf), [
    'pdf',
    'text',
    'docx',
    'pptx',
    'image',
    'image',
    'image',
  ]);
  assert.throws(() => formatOf('a.ppt'), /legacy/);
  assert.throws(() => formatOf('a.doc'), /legacy/);
  assert.throws(() => formatOf('photo.png.svg'), /format/);
  assert.equal(readBody('text', Buffer.from('\ufeff标题\n' + lead)).pages[0].blocks[0].text, '标题');
  assert.throws(() => readBody('text', new Uint8Array([0, 255, 1])), /encoding/);
  assert.throws(() => readBody('text', new Uint8Array(16 * 1024 * 1024 + 1)), /size/);
  assert(!readError(Error('test-file-to-never-display')).includes('test-file'));
});
test('PPTX 按放映顺序提取正文，忽略演讲者备注、隐藏页、批注和其他包成员', () => {
  const entries: Record<string, string> = slideParts();
  entries['ppt/notesSlides/notesSlide1.xml'] = '<a:t>' + hiddenNote + '</a:t>';
  entries['ppt/comments/comment1.xml'] = '<a:t>批注</a:t>';
  entries['ppt/slides/slide2.xml'] = entries['ppt/slides/slide2.xml'].replace(
    '<p:sld ',
    '<p:sld show="0" ',
  );
  entries['../ppt/slides/slide1.xml'] = 'ignored';
  for (const stored of [true, false]) {
    const doc = readBody('pptx', zip(entries, stored));
    assert.equal(doc.pages.length, 3);
    assert.equal(doc.pages[0].blocks[1].text, lead);
    assert.equal(doc.pages[1].blocks[1].text, rule);
    assert.equal(doc.pages[1].blocks[2].text, example);
    assert.equal(doc.pages[1].blocks[1].position, '第 2 张幻灯片 · 第 2 段');
    assert.equal(doc.pages[2].blocks.length, 0);
    assert(!JSON.stringify(doc).includes(hiddenNote));
  }
});
test('Word 正文能拼接文字片段和实体，排除删除内容、页眉和脚本', () => {
  const part = 'word/document.xml';
  const entries: Record<string, string> = wordParts();
  assert.equal(officePages('docx', zip(entries))[0].text, sections.flat().join('\n'));
  entries[part] =
    '<w:document><w:body><w:p><w:r><w:t>甲 &amp; </w:t><w:t>乙</w:t></w:r><w:del><w:r><w:t>删除</w:t></w:r></w:del></w:p><w:p><w:r><w:t>下一段</w:t></w:r><script>链接</script></w:p></w:body></w:document>';
  entries['word/header1.xml'] = hiddenNote;
  assert.equal(officePages('docx', zip(entries))[0].text, '甲 & 乙\n下一段');
});
test('损坏、截断、校验和异常、过度膨胀的文件和外部关系被拒绝', () => {
  const source = zip(wordParts());
  assert.throws(() => officePages('docx', source.subarray(0, source.length - 1)));
  const mystery = zip({ 'word/document.xml': '<w:document/>' });
  const central = mystery.readUInt32LE(mystery.length - 6);
  for (const [field, value] of [
    [16, 0],
    [20, 0xffffffff],
    [24, 0xfffffffe],
    [24, 1],
    [42, 0xffffffff],
  ]) {
    const bytes = Buffer.from(mystery);
    bytes.writeUInt32LE(value, central + field);
    assert.throws(() => officePages('docx', bytes));
  }
  assert.throws(
    () =>
      officePages(
        'docx',
        zip({ 'word/document.xml': '<!DOCTYPE x SYSTEM "file:///none"><w:document/>' }),
      ),
    /office/,
  );
  const entries: Record<string, string> = slideParts();
  const links = 'ppt/_rels/presentation.xml.rels';
  entries[links] = entries[links].replace(
    'Target="slides/slide3.xml"',
    'TargetMode="External" Target="https://untrusted.example.test/a"',
  );
  assert.throws(() => officePages('pptx', zip(entries)), /office/);
});
test('限制显式选段数量和字数，不能发送空条目', () => {
  const block = material('image', [{ page: 1, text: rule, scan: true }]).pages[0].blocks[0];
  const one = { block, text: rule };
  assert(selectionError([]));
  assert(!selectionError([one]));
  assert(selectionError([{ block, text: '\t' }]));
  assert(selectionError([{ block, text: 'x'.repeat(selectionLimit + 1) }]));
  assert(selectionError(Array(maxSelections + 1).fill(one)));
});
test('引文只认本次编号和逐字匹配，编辑后的文句不冒充原文', () => {
  const b = material('pdf', [{ page: 9, text: lead + '\n' + rule }]).pages[0].blocks;
  const selected = [
    { block: b[0], text: lead },
    { block: b[1], text: rule + '改写了四个字' },
  ];
  const proof = evidenceFor(
    '依据[1]：轮流取件\n依据【2】： “耗时最长的工位”\n依据[2]：改写了四个字\n依据[3]：流水线稳定后',
    selected,
  );
  assert(proof.unmatched);
  assert.deepEqual(
    proof.matches.map((m) => [m.number, m.original, m.position]),
    [
      [2, true, '第 9 页 · 第 2 段 · 已编辑'],
      [2, false, '第 9 页 · 第 2 段 · 已编辑'],
    ],
  );
  assert(evidenceFor('第 99 页：流水线稳定后', selected).unmatched);
  assert(evidenceFor('依据[2]：流水线稳定后', selected).unmatched);
  assert(!evidenceFor('依据[1]：流水线稳定后', selected).unmatched);
});
test('图片头部先验证类型和尺寸，不把伪装的 SVG 当题目图片', () => {
  const png = Buffer.alloc(30);
  png.writeUInt32BE(0x89504e47, 0);
  png.writeUInt32BE(0x0d0a1a0a, 4);
  png.write('IHDR', 12);
  png.writeUInt32BE(400, 16);
  png.writeUInt32BE(300, 20);
  assert.equal(imageType(png), 'image/png');
  png.writeUInt32BE(0xffffffff, 16);
  assert.throws(() => imageType(png), /dense/);
  const jpeg = Buffer.alloc(30);
  jpeg.set([255, 216, 255, 224, 0, 4, 0, 0, 255, 192, 0, 9, 8, 1, 0, 1, 2, 0]);
  assert.equal(imageType(jpeg), 'image/jpeg');
  const webp = Buffer.alloc(32);
  webp.write('RIFF', 0);
  webp.write('WEBPVP8X', 8);
  webp[24] = 200;
  webp[27] = 120;
  assert.equal(imageType(webp), 'image/webp');
  assert.throws(() => imageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), /image/);
  assert.throws(() => imageType(new Uint8Array(0)), /image/);
});
test('校对图只在图片页有效，空白图片也允许手动补录，选段本身不含图片', () => {
  const image = { jpeg: '/9j/QQ==', width: 120, height: 56 };
  const pages = [{ page: 1, text: '', scan: true }];
  assert.equal(material('image', pages, undefined, 1, image).photo, image);
  const block = material('image', [{ page: 1, text: lead }], undefined, 1, image).pages[0].blocks[0];
  assert(!JSON.stringify(block).includes(image.jpeg));
  assert.throws(
    () => material('image', pages, undefined, 1, { ...image, jpeg: 'https://example.test/' }),
    /empty/,
  );
  assert(!material('pdf', [{ page: 1, text: lead }], undefined, 1, image).photo);
});
test('去掉重复引文时仍保留未核对的句子和缺失编号警告', () => {
  const [block] = material('text', [{ page: 1, text: lead }]).pages[0].blocks;
  const result = evidenceFor('参考 [1] 和 [7]。\n依据[1]：流水线稳定后\n依据[2]：无效的引用', [
    { block, text: lead },
  ]);
  assert.equal(result.body, '参考 [1] 和 [7]。\n依据[2]：无效的引用');
  assert(result.unmatched);
  assert.equal(result.matches.length, 1);
});
