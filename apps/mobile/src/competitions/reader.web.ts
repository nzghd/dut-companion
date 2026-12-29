import { MAX_PDF, type PageText } from './model';
import { errorText, progressText, type ReaderMessage, type Progress } from './readStatus';

async function select(signal: AbortSignal) {
  return new Promise<File | null>((resolve) => {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'application/pdf,.pdf';
    picker.style.display = 'none';
    picker.setAttribute('aria-label', '选择本地竞赛目录 PDF');
    const cancel = () => finish(null);
    function finish(file: File | null) {
      signal.removeEventListener('abort', cancel);
      picker.remove();
      resolve(file);
    }
    signal.addEventListener('abort', cancel);
    picker.addEventListener('change', () => finish(picker.files?.[0] || null), { once: true });
    picker.addEventListener('cancel', cancel, { once: true });
    document.body.appendChild(picker);
    picker.click();
  });
}
export async function pickPages(signal: AbortSignal, report: Progress): Promise<PageText[] | null> {
  const file = await select(signal);
  if (!file || signal.aborted) return null;
  if (file.size > MAX_PDF) throw errorText('size');
  report('正在本机打开 PDF…');
  const input = await file.arrayBuffer();
  if (signal.aborted) return null;
  const embedded = document.getElementById('dut-pdf-worker')?.textContent;
  if (!embedded && location.protocol === 'file:') throw errorText('unsupported');
  function decode(value: string) {
    const raw = atob(value);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  const src = embedded
    ? URL.createObjectURL(new Blob([decode(embedded)], { type: 'text/javascript' }))
    : new URL('./dut-reader.js', document.baseURI).href;
  try {
    return await new Promise<PageText[] | null>((resolve, reject) => {
      const reader = new Worker(src);
      const cancel = () => close();
      const timer = setTimeout(() => close(undefined, 'timeout'), 300000);
      function close(result?: PageText[], error?: string) {
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        reader.terminate();
        if (error) reject(errorText(error));
        else resolve(result || null);
      }
      signal.addEventListener('abort', cancel);
      reader.onmessage = ({ data }: MessageEvent<ReaderMessage>) => {
        if (data.type === 'progress') report(progressText(data));
        else if (data.type === 'result') close(data.pages);
        else close(undefined, data.type === 'error' ? data.reason : 'read');
      };
      reader.onerror = (e) => {
        e.preventDefault();
        close(undefined, 'read');
      };
      reader.postMessage(input, [input]);
    });
  } finally {
    if (embedded) URL.revokeObjectURL(src);
  }
}
