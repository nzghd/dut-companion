// Parsing is confined to a disposable worker. Its data source is a single PDF
// byte array, never a URL. It sends back plain text and page numbers only.
import { WorkerMessageHandler } from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import TesseractCore from 'tesseract.js-core/tesseract-core-lstm.js';
import { data } from 'dut:local-data';
import { imageType, paintPhoto } from '../../apps/mobile/src/materials/tutor/study/photo';
globalThis.pdfjsWorker = { WorkerMessageHandler };
const bytes = (s) => {
  const raw = atob(s),
    array = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) array[i] = raw.charCodeAt(i);
  return array;
};
class Resources {
  async fetch({ kind, filename }) {
    if (kind === 'cMapUrl' && Object.hasOwn(data.table, filename)) return bytes(data.table[filename]);
    throw Error('no bundled resource');
  }
}
class Canvases {
  create(width, height) {
    if (width * height > 18000000 || Math.max(width, height) > 10000) throw Error('pixel-limit');
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext('2d', { willReadFrequently: true }) };
  }
  reset(pair, w, h) {
    if (w * h > 18000000 || Math.max(w, h) > 10000) throw Error('pixel-limit');
    pair.canvas.width = w;
    pair.canvas.height = h;
  }
  destroy(pair) {
    pair.canvas.width = pair.canvas.height = 0;
    pair.canvas = pair.context = null;
  }
}
class Filters {
  addFilter() {
    return 'none';
  }
  addHCMFilter() {
    return 'none';
  }
  addAlphaFilter() {
    return 'none';
  }
  addLuminosityFilter() {
    return 'none';
  }
  destroy() {}
}
// Retain visual columns on split ranking tables, including vertically centered,
// wrapped titles. Reading the whole page across would attach a right-hand rank
// or a continuation to the wrong entry.
function readLines(content, width) {
  const list = content.items
    .filter((i) => i.str?.trim())
    .map((i) => ({ s: i.str.trim(), x: i.transform[4] / width, y: i.transform[5] }));
  const nums = list.filter((i) => /^\d{1,3}$/.test(i.s));
  const levels = list.filter((i) => /^[A-E]$/.test(i.s));
  const right = nums.filter(
    (i) => i.x > 0.5 && i.x < 0.62 && levels.some((k) => k.x > 0.76 && Math.abs(k.y - i.y) < 3),
  );
  const pairs = right
    .map((b) => {
      const a = nums.find((i) => i.x < 0.18 && Math.abs(i.y - b.y) < 3);
      const end = levels.find((i) => i.x > 0.35 && i.x < 0.53 && Math.abs(i.y - b.y) < 3);
      if (!a || !end) return null;
      return { y: a.y, split: (end.x + b.x) / 2, left: [], right: [] };
    })
    .filter(Boolean)
    .sort((a, b) => b.y - a.y);
  const plain = content.items.map((i) => (i.str || '') + (i.hasEOL ? '\n' : '')).join('');
  if (pairs.length < 2) return plain;
  const rows = [];
  for (const t of list) {
    let near = null,
      gap = 17;
    for (const p of pairs) {
      const d = Math.abs(t.y - p.y);
      if (d < gap) {
        gap = d;
        near = p;
      }
    }
    if (
      near &&
      !/序号|^竞赛名称|^级别|^表[12]|^（竞赛证书|^各级别/.test(t.s) &&
      (gap < 3 || (t.x > 0.14 && t.x < near.split - 0.03) || (t.x > near.split + 0.045 && t.x < 0.88))
    ) {
      near[t.x < near.split ? 'left' : 'right'].push(t);
    } else {
      let row = rows.find((r) => Math.abs(t.y - r.y) < 2);
      if (!row) {
        row = { y: t.y, words: [] };
        rows.push(row);
      }
      row.words.push(t);
    }
  }
  const join = (arr) => arr.map((t) => t.s).join(' ');
  return [
    ...rows.map((r) => ({ y: r.y, text: join(r.words) })),
    ...pairs.map((p) => ({ y: p.y, text: join(p.left) + '\n' + join(p.right) })),
  ]
    .sort((a, b) => b.y - a.y)
    .map((r) => r.text)
    .join('\n');
}
let ocr;
async function recognize(page, study) {
  const size = page.getViewport({ scale: 1 });
  const view = page.getViewport({ scale: Math.min(1170 / size.width, 1660 / size.height) });
  const canvas = new OffscreenCanvas(Math.ceil(view.width), Math.ceil(view.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  await page.render({
    canvas,
    canvasContext: ctx,
    viewport: view,
    background: 'white',
    annotationMode: 0,
  }).promise;
  return words(canvas, ctx, !study);
}
async function words(canvas, ctx, table) {
  const w = canvas.width,
    h = canvas.height;
  let ys = [],
    xs = [];
  if (table) {
    // Suppress horizontal and vertical table rules, retain the characters.
    const pixels = ctx.getImageData(0, 0, w, h),
      p = pixels.data;
    const across = new Uint32Array(h),
      down = new Uint32Array(w);
    // A tilted scan can spread a single grid rule over several pixel rows.
    // Count columns covered within a small band, rather than black pixels alone.
    const span = 5;
    const previous = new Int32Array(w).fill(-100);
    for (let y = 0, k = 0; y < h; y++) {
      let last = -100;
      for (let x = 0; x < w; x++, k += 4) {
        if (p[k] < 126) {
          for (
            let cy = Math.max(0, y - span, previous[x] + span + 1);
            cy < Math.min(h, y + span + 1);
            cy++
          )
            across[cy]++;
          for (let cx = Math.max(0, x - span, last + span + 1); cx < Math.min(w, x + span + 1); cx++)
            down[cx]++;
          previous[x] = y;
          last = x;
        }
      }
    }
    const cuts = (counts, min) => {
      const positions = [];
      for (let i = 0; i < counts.length; i++) {
        if (counts[i] < min) continue;
        const start = i;
        while (i < counts.length && counts[i] >= min) i++;
        if (i - start < 19) positions.push(Math.round((start + i - 1) / 2));
      }
      return positions;
    };
    ys = cuts(across, w * 0.65);
    xs = ys.length >= 5 ? cuts(down, (ys.at(-1) - ys[0]) * 0.93) : [];
    for (let y = 0, k = 0; y < h; y++)
      for (let x = 0; x < w; x++, k += 4) {
        if (p[k] - p[k + 1] > 50) p[k] = p[k + 1] = p[k + 2] = 255;
      }
    ctx.putImageData(pixels, 0, 0);
  }
  const image = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  canvas.width = canvas.height = 0;
  return recognizeImage(image, table, w, h, ys, xs);
}
async function recognizeImage(image, table = false, w = 0, h = 0, ys = [], xs = []) {
  if (!ocr) {
    const m = await TesseractCore({
      wasmBinary: bytes(data.wasm),
      print: () => {},
      printErr: () => {},
    });
    m.FS.writeFile('chi_sim.traineddata', bytes(data.ch));
    const api = new m.TessBaseAPI();
    if (api.Init(null, 'chi_sim', 1, null) !== 0) throw Error('no-engine');
    api.SetVariable('tessedit_pageseg_mode', '6');
    api.SetVariable('user_defined_dpi', '200');
    ocr = { m, api };
  }
  const { m, api } = ocr;
  m.FS.writeFile('/input', image);
  if (api.SetImageFile(1, 0) === 1) throw Error('scan');
  let result;
  if (
    ys.length >= 5 &&
    ys.length <= 100 &&
    xs.length === 3 &&
    xs[1] - xs[0] < (xs[2] - xs[0]) * 0.25 &&
    xs[2] - xs[0] > w * 0.49
  ) {
    const read = (x, y, r, b) => {
      api.SetRectangle(x, y, r - x, b - y);
      return api.GetUTF8Text().trim().replace(/\s+/g, '');
    };
    const lines = [];
    if (ys[0] > h * 0.08) lines.push(read(0, 0, w, ys[0] - 7));
    for (let i = 0; i < ys.length - 1; i++) {
      if (ys[i + 1] - ys[i] < 15) continue;
      const left = read(xs[0] + 6, ys[i] + 6, xs[1] - 6, ys[i + 1] - 6);
      const right = read(xs[1] + 6, ys[i] + 6, xs[2] - 6, ys[i + 1] - 6);
      lines.push(left + ' | ' + right);
    }
    result = lines.join('\n');
  } else result = api.GetUTF8Text();
  api.Clear();
  m.FS.unlink('/input');
  return table
    ? result
    : result.replace(
        /([\p{Script=Han}，。？！、：；（）])[\t ]+(?=[\p{Script=Han}，。？！、：；（）])/gu,
        '$1',
      );
}
const LIMIT = 16 * 1024 * 1024;
async function photograph(bytes, ready) {
  const type = imageType(bytes);
  self.postMessage({ type: 'progress', n: 1, count: 1, scanned: true });
  if (ready) {
    if (type !== 'image/png') throw Error('image');
    return { text: await recognizeImage(bytes).catch(() => '') };
  }
  const photo = await createImageBitmap(new Blob([bytes], { type }));
  try {
    const canvas = new OffscreenCanvas(1, 1);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    paintPhoto(ctx, photo, photo.width, photo.height);
    // Keep only a bounded re-encoded preview, without the source EXIF or filename.
    const thumbnail = await canvas
      .convertToBlob({ type: 'image/jpeg', quality: 0.76 })
      .catch(() => null);
    let preview;
    if (thumbnail && thumbnail.type === 'image/jpeg' && thumbnail.size <= 1350000) {
      const raw = new Uint8Array(await thumbnail.arrayBuffer());
      let binary = '';
      for (let i = 0; i < raw.length; i += 16384)
        binary += String.fromCharCode(...raw.subarray(i, i + 16384));
      preview = { jpeg: btoa(binary), width: canvas.width, height: canvas.height };
    }
    const text = await words(canvas, ctx, false).catch(() => {
      if (!preview) throw Error('scan');
      return '';
    });
    return { text, photo: preview };
  } finally {
    photo.close();
  }
}
async function run(message) {
  const study = message?.study === true;
  const input = study ? message.input : message;

  const pdf = typeof input === 'string' ? bytes(input) : new Uint8Array(input);
  if (pdf.byteLength > LIMIT) throw Error('size');
  if (study && message.kind === 'image') {
    const { text, photo } = await photograph(pdf, message.ready);
    if (text.length > 18000) throw Error('dense');
    self.postMessage({
      type: 'result',
      kind: 'image',
      pages: [{ page: 1, text, scan: true }],
      total: 1,
      photo,
    });
    return;
  }
  if (!new TextDecoder().decode(pdf.subarray(0, 1024)).includes('%PDF-')) throw Error('format');
  const task = getDocument({
    data: pdf,
    isEvalSupported: false,
    disableAutoFetch: true,
    disableStream: true,
    useWorkerFetch: false,
    useSystemFonts: false,
    disableFontFace: true,
    enableXfa: false,
    verbosity: 0,
    maxImageSize: 18000000,
    canvasMaxAreaInBytes: 36000000,
    useWasm: false,
    CanvasFactory: Canvases,
    FilterFactory: Filters,
    BinaryDataFactory: Resources,
  });
  try {
    const doc = await task.promise;
    if (!study && doc.numPages > 50) throw Error('pages');
    const first = study ? message.first : 1;
    if (!Number.isSafeInteger(first) || first < 1 || first > doc.numPages) throw Error('range');
    const last = study ? Math.min(first + 39, doc.numPages) : doc.numPages;
    const pages = [];
    for (let n = first; n <= last; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let raw = study
        ? content.items.map((i) => (i.str || '') + (i.hasEOL ? '\n' : '')).join('')
        : readLines(content, page.view[2] - page.view[0]);
      const scanned = study ? !raw.trim() : raw.replace(/[^\p{Letter}]/gu, '').length < 8;
      self.postMessage({ type: 'progress', n, count: last, scanned });
      if (scanned && (!study || typeof OffscreenCanvas !== 'undefined'))
        raw = await recognize(page, study);
      if (raw.length > 18000) throw Error('dense');
      pages.push({ page: n, text: raw, scan: scanned });
      page.cleanup();
    }
    self.postMessage({ type: 'result', pages, ...(study ? { kind: 'pdf', total: doc.numPages } : {}) });
  } finally {
    await task.destroy();
  }
}
self.onmessage = ({ data: input }) =>
  run(input).catch((e) => {
    const reason =
      e.name === 'PasswordException'
        ? 'password'
        : ['size', 'pages', 'dense', 'format', 'range', 'image'].includes(e.message)
          ? e.message
          : ocr
            ? 'scan'
            : 'read';
    self.postMessage({ type: 'error', reason });
  });
