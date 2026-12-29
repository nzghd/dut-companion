export const maxSelections = 6;
export const selectionLimit = 3600;
export const maxDocument = 600000;
export const maxFile = 16 * 1024 * 1024;
export const pdfWindow = 40;
export type Kind = 'pdf' | 'pptx' | 'docx' | 'image' | 'text' | 'paste' | 'card';
export type PageText = { page: number; text: string; scan?: boolean };
export type Paragraph = Readonly<{ id: string; position: string; text: string; scan: boolean }>;
export type Section = { page: number; label: string; blocks: Paragraph[] };
export type Photo = { jpeg: string; width: number; height: number };
export type Material = { kind: Kind; pages: Section[]; total: number; title: string; photo?: Photo };
export type Excerpt = { block: Paragraph; text: string };

export const labels: Record<Kind, string> = {
  pdf: 'PDF',
  pptx: 'PPTX',
  docx: 'Word 正文',
  image: '图片识别',
  text: '文本',
  paste: '我的笔记',
  card: '资料库',
};
const sectionName = (kind: Kind, n: number) =>
  kind === 'pdf'
    ? '第 ' + n + ' 页'
    : kind === 'pptx'
      ? '第 ' + n + ' 张幻灯片'
      : kind === 'image'
        ? '图片识别'
        : kind === 'card'
          ? '资料库'
          : '第 ' + n + ' 组';

function parts(value: string) {
  // Use paragraph breaks where present. Avoid splitting a surrogate pair or dropping a formula.
  const output: string[] = [];
  for (const raw of value.split(/\r\n?|\n|\u2028|\u2029/u)) {
    let line = raw.trim();
    while (line.length > 700) {
      let cut = 700;
      for (let i = 699; i >= 350; i--) {
        if (/[。？！；.!?；\s]/u.test(line[i])) {
          cut = i + 1;
          break;
        }
      }
      if (/[\uD800-\uDBFF]/.test(line[cut - 1])) cut--;
      output.push(line.slice(0, cut).trimEnd());
      line = line.slice(cut).trimStart();
    }
    if (line) output.push(line);
  }
  return output;
}
export function material(
  kind: Kind,
  input: PageText[],
  title = labels[kind],
  total?: number,
  preview?: Photo,
): Material {
  if (!Array.isArray(input) || input.length > 1000 || !input.length) throw Error('empty');
  const group = kind === 'text' || kind === 'paste' || kind === 'docx';
  let chars = 0,
    count = 0;
  const pages: Section[] = [];
  for (const item of input) {
    if (!Number.isSafeInteger(item.page) || item.page <= 0 || typeof item.text !== 'string')
      throw Error('read');
    chars += item.text.length;
    if (chars > maxDocument) throw Error('dense');
    const blocks = parts(item.text);
    let section: Section | undefined;
    for (const [index, text] of blocks.entries()) {
      if (++count > 24000) throw Error('dense');
      // A page number is meaningful in PDF and slides only. Group flowing text by paragraph.
      if (!section || (group && section.blocks.length === 24)) {
        const page = group ? pages.length + 1 : item.page;
        section = { page, label: sectionName(kind, page), blocks: [] };
        pages.push(section);
      }
      const position = group ? '第 ' + count + ' 段' : section.label + ' · 第 ' + (index + 1) + ' 段';
      section.blocks.push(
        Object.freeze({ id: String(count), position, text, scan: Boolean(item.scan) }),
      );
    }
    if (!group && !section)
      pages.push({ page: item.page, label: sectionName(kind, item.page), blocks: [] });
  }
  const photo =
    kind === 'image' &&
    preview &&
    preview.width > 0 &&
    preview.height > 0 &&
    preview.width <= 2200 &&
    preview.height <= 2200 &&
    preview.jpeg.length <= 1800000 &&
    /^\/9j\/[a-z\d+/]+=*$/i.test(preview.jpeg)
      ? preview
      : undefined;
  if (!count && !photo) throw Error('empty');
  return { kind, pages, title, total: total ?? pages.length, ...(photo ? { photo } : {}) };
}
export function selectionError(selected: readonly Excerpt[]) {
  if (!selected.length) return '请先选择原文中的一段。';
  if (selected.length > maxSelections) return '一次最多选 ' + maxSelections + ' 段。';
  if (selected.some((item) => !item.text.trim())) return '选段内容为空，请补充或移除。';
  if (selected.reduce((n, item) => n + item.text.trim().length, 0) > selectionLimit)
    return '选段合计超过 ' + selectionLimit + ' 字，请精简或移除部分内容。';
  return '';
}
export function matchingPages(source: Material, search: string) {
  const query = search.trim().toLowerCase();
  if (!query) return source.pages;
  return source.pages
    .map((section) => ({
      ...section,
      blocks: section.blocks.filter((b) => b.text.toLowerCase().includes(query)),
    }))
    .filter((s) => s.blocks.length);
}
export function locationOf(item: Excerpt) {
  return (
    item.block.position +
    (item.block.scan ? ' · 识别文字' : '') +
    (item.text.trim() !== item.block.text ? ' · 已编辑' : '')
  );
}

// A citation is a location, not a correctness score. Accept only verbatim spans
// within the numbered text that the learner actually reviewed and shared.
export function evidenceFor(reply: string, selected: readonly Excerpt[]) {
  const matches: { number: number; position: string; quote: string; original: boolean }[] = [];
  let unmatched = false;
  const content: string[] = [];
  const mentioned = new Set<number>();
  for (const line of reply.split(/\r?\n/u)) {
    const entry = /^依据\s*[\[【](\d{1,2})[\]】]\s*[:：]\s*(.+)$/u.exec(line.trim());
    if (!entry) {
      content.push(line);
      for (const match of line.matchAll(/[\[【](\d{1,3})[\]】]/gu)) mentioned.add(Number(match[1]));
      continue;
    }
    const number = Number(entry[1]),
      item = selected[number - 1];
    const quote = entry[2].trim().replace(/^(?:“(.+)”|"(.+)"|「(.+)」)$/u, '$1$2$3');
    if (!item || quote.length < 4 || quote.length > 120 || !item.text.trim().includes(quote)) {
      unmatched = true;
      content.push(line);
      continue;
    }
    if (!matches.some((m) => m.quote === quote && m.number === number))
      matches.push({
        number,
        position: locationOf(item),
        quote,
        original: item.block.text.includes(quote),
      });
  }
  if ([...mentioned].some((number) => !matches.some((m) => m.number === number))) unmatched = true;
  return { matches, unmatched: unmatched || !matches.length, body: content.join('\n').trim() };
}
