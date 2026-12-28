import { mkdir, writeFile, rename, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { channels, coreIds, registry } from '../../packages/content/src/notices/sources.ts';
import { checkFeed, collect, freshFeed, stats } from '../../packages/content/src/notices/model.ts';
import { refresh, dueChannels } from '../../packages/content/src/notices/refresh.ts';
import { beijingDate } from '../../packages/domain/src/dates.ts';
const dest = fileURLToPath(
  new URL('../../packages/content/src/notices/snapshot.json', import.meta.url),
);
const report = fileURLToPath(
  new URL('../../artifacts/notice-center/sync-report.json', import.meta.url),
);
const options = process.argv.slice(2);
const get = (name: string) => options.find((s) => s.startsWith('--' + name + '='))?.split('=')[1];
const keys =
  get('only')?.split(',') ?? (options.includes('--core') ? coreIds : channels.map((s) => s.id));
if (!keys.every((k) => registry.has(k))) throw Error('未知栏目');
const original = existsSync(dest) ? checkFeed(JSON.parse(await readFile(dest, 'utf8'))) : freshFeed();
const ids = options.includes('--due') ? dueChannels(original, keys, Date.now()) : keys;
async function file(path: string, data: string) {
  await mkdir(dirname(path), { recursive: true });
  const temp = path + '.' + process.pid + '.tmp';
  await writeFile(temp, data);
  await rename(temp, path);
}
const time = new Date().toISOString();
const result = checkFeed(
  await refresh(original, {
    send: (url, init) => fetch(url, init),
    keys: ids,
    maxDetails: options.includes('--lists-only') ? 0 : 20,
    workers: 3,
    interval: 1500,
    onStep: (key, n, total, b) => {
      const s = b[key];
      console.log(
        n + '/' + total,
        key,
        s.state,
        s.rows.length,
        s.rows.filter((r) => r.due).length + ' deadlines',
      );
    },
  }),
);
const records = collect(result);
const data = JSON.stringify(result) + '\n';
const log = {
  started: time,
  finished: new Date().toISOString(),
  timezone: 'Asia/Shanghai',
  ...stats(result),
  requested: ids.length,
  returned: ids.filter((id) => result.channels[id].state === 'ok').length,
  unique: records.length,
  raw: Object.values(result.channels).reduce((v, b) => v + b.rows.length, 0),
  dates: records.filter((n) => n.date).length,
  originals: records.filter((n) => n.refs.length > 1).length,
  withDue: records.filter((n) => n.due).length,
  upcoming: records.filter((n) => n.due && n.due >= beijingDate(Date.now())).length,
  sha256: createHash('sha256').update(data).digest('hex'),
};
console.log(log);
if (ids.length && log.returned === 0) {
  console.error('未取得新的公开列表。保留上次的数据。');
  process.exitCode = 2;
} else if (ids.length) {
  await file(dest, data);
  await file(
    report,
    JSON.stringify(
      {
        ...log,
        channels: channels.map((s) => {
          const r = result.channels[s.id];
          return {
            id: s.id,
            source: s.name,
            section: s.section,
            url: s.url,
            attempt: ids.includes(s.id),
            state: r?.state,
            at: r?.at,
            seen: r?.seen,
            count: r?.rows.length ?? 0,
            dated: r?.rows.filter((x) => x.date).length ?? 0,
            reviewed: r?.rows.filter((x) => x.checked).length ?? 0,
            dates: r?.rows.filter((x) => x.due).length ?? 0,
          };
        }),
      },
      null,
      2,
    ) + '\n',
  );
}
