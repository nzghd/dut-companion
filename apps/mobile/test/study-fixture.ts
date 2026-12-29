import { crc32, deflateRawSync } from 'node:zlib';

// Fully synthetic study material. Filenames, hidden parts and IDs are intentional
// canaries for the local reading and consent tests.
export const lead = '流水线稳定后，相邻两件成品下线的时间间隔，称为整条线的生产节拍。';
export const rule = '在各工位可同时加工不同工件、供料充足的条件下，生产节拍由耗时最长的工位决定。';
export const example =
  '甲工位每件用时 4 分钟，乙工位每件用时 6 分钟。流水线稳定后，每隔多久能完成一件？';
export const other = '延伸阅读留待下周讨论。';
export const hiddenNote = '仅演讲者可见的合成备注';
export const sections = [
  ['工业工程 · 流水线', lead],
  ['谁决定生产节拍？', rule, example],
  ['课后任务', other],
];
export function zip(files: Record<string, string>, stored = false) {
  const local: Buffer[] = [],
    table: Buffer[] = [];
  let at = 0,
    size = 0;
  for (const [name, content] of Object.entries(files)) {
    const source = Buffer.from(content);
    const path = Buffer.from(name);
    const data = stored ? source : deflateRawSync(source);
    const file = Buffer.alloc(30);
    file.writeUInt32LE(0x04034b50);
    file.writeUInt16LE(20, 4);
    file.writeUInt16LE(0x800, 6);
    file.writeUInt16LE(stored ? 0 : 8, 8);
    file.writeUInt16LE(0x5c21, 12);
    file.writeUInt32LE(crc32(source), 14);
    file.writeUInt32LE(data.length, 18);
    file.writeUInt32LE(source.length, 22);
    file.writeUInt16LE(path.length, 26);
    local.push(file, path, data);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50);
    row.writeUInt16LE(20, 4);
    file.copy(row, 6, 4);
    row.writeUInt32LE(at, 42);
    table.push(row, path);
    size += row.length + path.length;
    at += file.length + path.length + data.length;
  }
  const end = Buffer.alloc(22),
    count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, ...table, end]);
}
const ns = 'http://schemas.openxmlformats.org/';
const r = ns + 'officeDocument/2006/relationships';
const rels = (rows: string[][]) =>
  '<Relationships xmlns="' +
  ns +
  'package/2006/relationships">' +
  rows
    .map(
      ([id, kind, to]) =>
        '<Relationship Id="' + id + '" Type="' + r + '/' + kind + '" Target="' + to + '"/>',
    )
    .join('') +
  '</Relationships>';
function base(file: string, entries: Record<string, string>) {
  return {
    '[Content_Types].xml':
      '<Types xmlns="' +
      ns +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      Object.entries(entries)
        .map(
          ([part, kind]) =>
            '<Override PartName="/' +
            part +
            '" ContentType="application/vnd.openxmlformats-officedocument.' +
            kind +
            '+xml"/>',
        )
        .join('') +
      '</Types>',
    '_rels/.rels': rels([['rId1', 'officeDocument', file]]),
  };
}
export const wordParts = () => {
  const file = 'word/document.xml';
  return {
    ...base(file, { [file]: 'wordprocessingml.document.main' }),
    [file]:
      '<w:document xmlns:w="' +
      ns +
      'wordprocessingml/2006/main"><w:body>' +
      sections
        .flat()
        .map((line) => '<w:p><w:r><w:rPr><w:sz w:val="28"/></w:rPr><w:t>' + line + '</w:t></w:r></w:p>')
        .join('') +
      '<w:sectPr/></w:body></w:document>',
  };
};
const pns =
  ' xmlns:p="' +
  ns +
  'presentationml/2006/main" xmlns:a="' +
  ns +
  'drawingml/2006/main" xmlns:r="' +
  r +
  '"';
const tree =
  '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
function shape(line: string, index: number) {
  const title = index === 0;
  return (
    '<p:sp><p:nvSpPr><p:cNvPr id="' +
    (index + 2) +
    '" name="文字 ' +
    (index + 1) +
    '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
    '<p:spPr><a:xfrm><a:off x="790000" y="' +
    (720000 + index * 1630000) +
    '"/><a:ext cx="10500000" cy="1570000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>' +
    '<p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="' +
    (title ? 3250 : 2180) +
    '" b="' +
    (title ? 1 : 0) +
    '"><a:solidFill><a:srgbClr val="' +
    (title ? '0759B8' : '172E4C') +
    '"/></a:solidFill><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t>' +
    line +
    '</a:t></a:r></a:p></p:txBody></p:sp>'
  );
}
export function slideParts() {
  const file = 'ppt/presentation.xml',
    master = 'ppt/slideMasters/slideMaster1.xml',
    layout = 'ppt/slideLayouts/slideLayout1.xml';
  // Physical filenames deliberately differ from presentation order.
  const order = [3, 1, 2];
  const links = [['master', 'slideMaster', 'slideMasters/slideMaster1.xml']];
  const entries: Record<string, string> = {
    [file]: 'presentationml.presentation.main',
    [master]: 'presentationml.slideMaster',
    [layout]: 'presentationml.slideLayout',
  };
  const slides: Record<string, string> = {};
  for (const [i, n] of order.entries()) {
    const path = 'slides/slide' + n + '.xml';
    links.push(['s' + n, 'slide', path]);
    entries['ppt/' + path] = 'presentationml.slide';
    slides['ppt/' + path] =
      '<p:sld' +
      pns +
      '><p:cSld>' +
      tree +
      sections[i].map(shape).join('') +
      '</p:spTree></p:cSld></p:sld>';
    slides['ppt/slides/_rels/slide' + n + '.xml.rels'] = rels([
      ['layout', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
    ]);
  }
  return {
    ...base(file, entries),
    ...slides,
    [file]:
      '<p:presentation' +
      pns +
      '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="master"/></p:sldMasterIdLst><p:sldIdLst>' +
      order.map((n) => '<p:sldId id="' + (255 + n) + '" r:id="s' + n + '"/>').join('') +
      '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>',
    'ppt/_rels/presentation.xml.rels': rels(links),
    [master]:
      '<p:sldMaster' +
      pns +
      '><p:cSld>' +
      tree +
      '</p:spTree></p:cSld><p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" tx1="dk1" tx2="dk2" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="layout"/></p:sldLayoutIdLst></p:sldMaster>',
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels([
      ['layout', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
    ]),
    [layout]:
      '<p:sldLayout' +
      pns +
      ' type="blank"><p:cSld name="空白">' +
      tree +
      '</p:spTree></p:cSld></p:sldLayout>',
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels([
      ['master', 'slideMaster', '../slideMasters/slideMaster1.xml'],
    ]),
  };
}
