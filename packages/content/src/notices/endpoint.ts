import type { Send } from './refresh';
import { checkFeed, combine, stats, type Feed } from './model';

// A build may use the department's approved, public mirror. This value is never taken from a
// deep link, OCR import, user profile or downloaded list. A bad setting must fail closed.
export function endpoint(origin: string) {
  if (!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){1,4}dlut\.edu\.cn$/.test(origin))
    throw Error('通知站点配置无效');
  return origin + '/notices/feed.json';
}
export async function readPublished(origin: string, base: Feed, send: Send, signal: AbortSignal) {
  const url = endpoint(origin);
  const child = new AbortController(),
    abort = () => child.abort();
  if (signal.aborted) throw Error('已停止');
  signal.addEventListener('abort', abort);
  const timer = setTimeout(abort, 15000);
  try {
    const response = await send(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: child.signal,
    });
    const cap = 3600000;
    if (
      response.status !== 200 ||
      response.redirected ||
      (response.url && response.url !== url) ||
      !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') || '') ||
      Number(response.headers.get('content-length')) > cap ||
      !response.body
    ) {
      await response.body?.cancel().catch(() => {});
      throw Error('通知服务暂不可用');
    }
    const reader = response.body.getReader(),
      parts: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > cap) {
          await reader.cancel();
          throw Error('索引过大');
        }
        parts.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }
    const fresh = checkFeed(JSON.parse(new TextDecoder().decode(bytes)));
    if (
      !stats(fresh).usable ||
      Object.values(fresh.channels).some((b) => Date.parse(b.at) > Date.now() + 300000)
    )
      throw Error('索引时间或来源无效');
    if (signal.aborted) throw Error('已停止');
    return {
      feed: combine(base, fresh),
      refreshing: response.headers.get('X-Notice-Refreshing') === '1',
      failed: response.headers.get('X-Notice-Failed') === '1',
    };
  } finally {
    signal.removeEventListener('abort', abort);
    clearTimeout(timer);
  }
}
