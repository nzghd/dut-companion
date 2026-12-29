import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFeed, combine, stats, type Feed } from '../../packages/content/src/notices/model.ts';
import { channels } from '../../packages/content/src/notices/sources.ts';
import { dueChannels, refresh, type Send } from '../../packages/content/src/notices/refresh.ts';

export function service(
  initial: Feed,
  send: Send,
  store: (data: Feed) => Promise<void>,
  clock = Date.now,
) {
  let snapshot = initial,
    active: Promise<void> | undefined,
    pausedUntil = 0;
  let failure = false;
  const controller = new AbortController();
  const keys = channels.map((s) => s.id);
  return {
    read: () => snapshot,
    busy: () => !!active,
    failure: () => failure,
    async close() {
      controller.abort();
      await active;
    },
    start() {
      if (controller.signal.aborted || active || clock() < pausedUntil) return active;
      const due = dueChannels(snapshot, keys, clock());
      if (!due.length) return;
      active = refresh(snapshot, {
        send,
        signal: controller.signal,
        keys: due,
        workers: 3,
        maxDetails: 20,
        interval: 1500,
        now: clock,
      })
        .then(async (result) => {
          const clean = checkFeed(result);
          if (!due.some((k) => clean.channels[k].state === 'ok')) throw Error('本轮无可用列表');
          await store(clean);
          snapshot = clean;
          failure = false;
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          failure = true;
          pausedUntil = clock() + 30 * 60 * 1000;
          console.error('更新失败，继续使用现有索引。');
        })
        .finally(() => {
          active = undefined;
        });
      return active;
    },
  };
}

export async function listen(opts: {
  root: string;
  port: number;
  parent: string;
  online: boolean;
  cache: string;
}) {
  const origin = 'http://127.0.0.1:' + opts.port;
  const parent = new URL(opts.parent);
  if (
    parent.origin === origin ||
    parent.origin !== opts.parent ||
    (parent.protocol !== 'https:' && !(parent.protocol === 'http:' && parent.hostname === '127.0.0.1'))
  )
    throw Error('请使用明确的学院来源');
  const load = async (p: string) => checkFeed(JSON.parse(await readFile(p, 'utf8')));
  const folder = join(opts.root, 'notices');
  let data = await load(join(folder, 'feed.json'));
  if (!stats(data).usable) throw Error('缺少可用的索引');
  const file = join(opts.cache, 'latest.json');
  if (existsSync(file)) {
    try {
      data = combine(data, await load(file));
    } catch {
      console.warn('上次索引不可用，使用随附数据。');
    }
  }
  const api = service(
    data,
    (url, init) => fetch(url, init),
    async (next) => {
      await mkdir(opts.cache, { recursive: true });
      const temp = file + '.' + process.pid + '.tmp';
      await writeFile(temp, JSON.stringify(next));
      await rename(temp, file);
    },
  );
  const files: Record<string, string> = {
    'index.html': 'text/html; charset=utf-8',
    'notice.js': 'text/javascript; charset=utf-8',
    'notice.css': 'text/css; charset=utf-8',
    'embed.js': 'text/javascript; charset=utf-8',
    'embed.css': 'text/css; charset=utf-8',
  };
  let cached: { feed: Feed; body: Buffer; etag: string } | undefined;
  function responseBody(feed: Feed) {
    if (cached?.feed === feed) return cached;
    const body = Buffer.from(JSON.stringify(feed));
    cached = { feed, body, etag: '"' + createHash('sha256').update(body).digest('hex') + '"' };
    return cached;
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors " +
        parent.origin +
        "; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'",
    );
    try {
      if (req.method !== 'GET' || req.headers.host !== new URL(origin).host) {
        res.writeHead(403).end();
        return;
      }
      if (req.url === '/' || req.url === '/notices') {
        res.writeHead(302, { location: '/notices/' }).end();
        return;
      }
      if (req.url === '/notices/feed.json') {
        if (opts.online) void api.start();
        const { body, etag } = responseBody(api.read());
        res.setHeader('ETag', etag);
        res.setHeader('X-Notice-Refreshing', api.busy() ? '1' : '0');
        res.setHeader('X-Notice-Failed', api.failure() ? '1' : '0');
        if (req.headers['if-none-match'] === etag) {
          res.writeHead(304).end();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Length', Buffer.byteLength(body));
        res.end(body);
        return;
      }
      if (!req.url?.startsWith('/notices/')) {
        res.writeHead(404).end();
        return;
      }
      const name = req.url.slice(9) || 'index.html';
      if (!Object.hasOwn(files, name)) {
        res.writeHead(404).end();
        return;
      }
      const body = await readFile(join(folder, name));
      res.writeHead(200, { 'Content-Type': files[name] });
      res.end(body);
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port, '127.0.0.1', () => resolve());
  });
  return {
    origin,
    api,
    close: async () => {
      await Promise.all([
        api.close(),
        new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeIdleConnections();
        }),
      ]);
    },
  };
}
export const here = dirname(fileURLToPath(import.meta.url));
