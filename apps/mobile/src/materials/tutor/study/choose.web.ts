import { fromByteArray, toByteArray } from 'base64-js';
import { imageType, paintPhoto } from './photo';
import { material, maxFile, type Material, type Photo } from './material';
import {
  formatOf,
  progress,
  readBody,
  type ImportMode,
  type Report,
  type ReaderMessage,
} from './files';

function select(mode: ImportMode, signal: AbortSignal) {
  return new Promise<File | null>((resolve) => {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept =
      mode === 'file'
        ? '.pdf,.pptx,.docx,.txt,.md,.markdown,.jpg,.jpeg,.png,.webp'
        : 'image/jpeg,image/png,image/webp';
    if (mode === 'camera') picker.setAttribute('capture', 'environment');
    picker.setAttribute('aria-label', mode === 'file' ? '选择本地学习资料' : '选择本地题目照片');
    picker.style.display = 'none';
    const cancel = () => finish(null);
    function finish(file: File | null) {
      signal.removeEventListener('abort', cancel);
      picker.remove();
      resolve(file);
    }
    picker.addEventListener('change', () => finish(picker.files?.[0] ?? null), { once: true });
    picker.addEventListener('cancel', cancel, { once: true });
    signal.addEventListener('abort', cancel, { once: true });
    document.body.appendChild(picker);
    picker.click();
  });
}
export async function choose(
  mode: ImportMode,
  first: number,
  signal: AbortSignal,
  report: Report,
): Promise<Material | null> {
  if (signal.aborted) return null;
  const file = await select(mode, signal);
  if (!file || signal.aborted) return null;
  if (file.size > maxFile) throw Error('size');
  const kind = formatOf(file.name);
  if (mode !== 'file' && kind !== 'image') throw Error('image');
  report('正在本机打开资料…');
  let input = await file.arrayBuffer();
  if (signal.aborted) return null;
  if (kind !== 'image' && kind !== 'pdf') return readBody(kind, new Uint8Array(input));
  // WebKit on some desktop platforms has neither OffscreenCanvas nor
  // ImageBitmap decoding in a worker. Use a detached canvas for that step only.
  const ready =
    kind === 'image' &&
    (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined');
  let preview: Photo | undefined;
  if (ready) {
    const bytes = new Uint8Array(input);
    const photo = new Image();
    photo.src = 'data:' + imageType(bytes) + ';base64,' + fromByteArray(bytes);
    try {
      await photo.decode();
      if (signal.aborted) return null;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw Error('image');
      paintPhoto(ctx, photo, photo.naturalWidth, photo.naturalHeight);
      preview = {
        jpeg: canvas.toDataURL('image/jpeg', 0.76).split(',')[1] ?? '',
        width: canvas.width,
        height: canvas.height,
      };
      const png = canvas.toDataURL('image/png').split(',')[1];
      canvas.width = canvas.height = 0;
      input = new Uint8Array(toByteArray(png)).buffer;
    } finally {
      photo.removeAttribute('src');
    }
  }
  const embedded = document.getElementById('dut-pdf-worker')?.textContent;
  if (!embedded && location.protocol === 'file:') throw Error('unsupported');
  const src = embedded
    ? URL.createObjectURL(
        new Blob([new Uint8Array(toByteArray(embedded))], { type: 'text/javascript' }),
      )
    : new URL('./dut-reader.js', document.baseURI).href;
  try {
    return await new Promise<Material | null>((resolve, reject) => {
      const worker = new Worker(src);
      const cancel = () => finish(null);
      const timer = setTimeout(() => finish(null, Error('timeout')), 300000);
      function finish(value: Material | null, error?: unknown) {
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        worker.terminate();
        if (error) reject(error);
        else resolve(value);
      }
      signal.addEventListener('abort', cancel, { once: true });
      worker.onerror = (e) => {
        e.preventDefault();
        finish(null, Error('read'));
      };
      worker.onmessage = ({ data }: MessageEvent<ReaderMessage>) => {
        if (data.type === 'progress') return report(progress(data));
        if (data.type === 'result' && data.kind === kind) {
          try {
            finish(material(kind, data.pages, undefined, data.total, preview ?? data.photo));
          } catch (error) {
            finish(null, error);
          }
        } else finish(null, Error(data.type === 'error' ? data.reason : 'read'));
      };
      worker.postMessage({ study: true, kind, input, first, ready }, [input]);
    });
  } finally {
    if (embedded) URL.revokeObjectURL(src);
  }
}
