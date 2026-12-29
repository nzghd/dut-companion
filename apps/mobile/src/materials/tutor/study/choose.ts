import { requireOptionalNativeModule } from 'expo';
import { toByteArray } from 'base64-js';
import { material, type Material } from './material';
import { progress, readBody, type ImportMode, type Report, type ReaderMessage } from './files';

type Reader = {
  pickStudy?: (token: string, mode: ImportMode, first: number) => Promise<string>;
  cancel: (token: string) => void;
  progress: () => string;
};
let next = 0;
export async function choose(
  mode: ImportMode,
  first: number,
  signal: AbortSignal,
  report: Report,
): Promise<Material | null> {
  if (signal.aborted) return null;
  const reader = requireOptionalNativeModule<Reader>('PolicyReader');
  if (!reader?.pickStudy) throw Error('unsupported');
  const token = 'study-' + Date.now().toString(36) + '-' + ++next;
  const cancel = () => reader.cancel(token);
  signal.addEventListener('abort', cancel, { once: true });
  const watch = setInterval(() => {
    const raw = reader.progress();
    if (raw && !signal.aborted) {
      try {
        const msg: ReaderMessage = JSON.parse(raw);
        if (msg.type === 'progress') report(progress(msg));
      } catch {
        /* Ignore incomplete progress. */
      }
    }
  }, 450);
  try {
    const raw = await reader.pickStudy(token, mode, first);
    if (signal.aborted) return null;
    const result: ReaderMessage = JSON.parse(raw);
    if (result.type === 'cancel') return null;
    if (result.type === 'error') throw Error(result.reason);
    if (result.type === 'file') return readBody(result.format, toByteArray(result.data));
    if (result.type === 'result')
      return material(result.kind, result.pages, undefined, result.total, result.photo);
    throw Error('read');
  } finally {
    clearInterval(watch);
    signal.removeEventListener('abort', cancel);
  }
}
