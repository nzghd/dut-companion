import { requireOptionalNativeModule } from 'expo';
import { errorText, progressText, type ReaderMessage, type Progress } from './readStatus';
import type { PageText } from './model';

type Reader = {
  pick: (token: string) => Promise<string>;
  cancel: (token: string) => void;
  progress: () => string;
};
export async function pickPages(signal: AbortSignal, report: Progress): Promise<PageText[] | null> {
  const reader = requireOptionalNativeModule<Reader>('PolicyReader');
  if (!reader) throw errorText('unsupported');
  const token = 'doc-' + Date.now().toString(36);
  const cancel = () => reader.cancel(token);
  const watch = setInterval(() => {
    const raw = reader.progress();
    if (raw && !signal.aborted) report(progressText(JSON.parse(raw)));
  }, 450);
  signal.addEventListener('abort', cancel);
  try {
    const message: ReaderMessage = await reader
      .pick(token)
      .then((s) => JSON.parse(s))
      .catch(() => {
        throw errorText();
      });
    if (signal.aborted || message.type === 'cancel') return null;
    if (message.type === 'error') throw errorText(message.reason);
    if (message.type !== 'result') throw errorText();
    return message.pages;
  } finally {
    clearInterval(watch);
    signal.removeEventListener('abort', cancel);
  }
}
