import { beijingDate, addDays } from '@dut/domain';
import { channels, registry, type Source } from './sources';
import { type Feed, type Story, type Condition, articleURL, wxLink } from './model';
import { detail, parseList } from './parse';

export type Send = (
  url: string,
  init: RequestInit,
) => Promise<Pick<Response, 'status' | 'redirected' | 'url' | 'headers' | 'body'>>;
type Options = {
  send: Send;
  keys: readonly string[];
  now?: () => number;
  signal?: AbortSignal;
  pause?: (ms: number) => Promise<void>;
  interval?: number;
  maxDetails?: number;
  workers?: number;
  onStep?: (key: string, done: number, total: number, states: Feed['channels']) => void;
};
class Failure extends Error {
  constructor(readonly state: Condition) {
    super(state);
  }
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const ttl = 6 * 3600 * 1000;
export function dueChannels(feed: Feed, keys: readonly string[], time: number) {
  return keys.filter((id) => {
    const b = feed.channels[id];
    return (
      registry.has(id) &&
      (!b ||
        Date.parse(b.at) > time + 300000 ||
        time - Date.parse(b.at) >= (b.state === 'ok' ? ttl : 1800000))
    );
  });
}
const agent = 'DUT-Companion-Notices';
// Read only public lists and a small number of public notice texts. No cookies or referral data.
async function read(url: string, send: Send, signal?: AbortSignal, robots = false) {
  const ctrl = new AbortController();
  const abort = () => ctrl.abort();
  if (signal?.aborted) throw new Failure('offline');
  const timer = setTimeout(abort, 12500);
  signal?.addEventListener('abort', abort);
  try {
    const r = await send(url, {
      method: 'GET',
      signal: ctrl.signal,
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: {
        Accept: robots ? 'text/plain' : 'text/html',
        'User-Agent': agent + '/1.0 (public university notices only)',
      },
    });
    const cap = robots ? 300000 : 1600000;
    if (
      r.status !== 200 ||
      r.redirected ||
      (r.url && r.url !== url) ||
      !r.body ||
      (!robots && !/^text\/html(?:;|$)/i.test(r.headers.get('content-type') || '')) ||
      Number(r.headers.get('content-length')) > cap
    ) {
      await r.body?.cancel().catch(() => {});
      if (robots && (r.status === 404 || r.status === 410)) return '';
      throw new Failure([401, 403, 429].includes(r.status) ? 'restricted' : 'failed');
    }
    const reader = r.body.getReader();
    const bytes: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > cap) {
          await reader.cancel();
          throw new Failure('layout');
        }
        bytes.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const buf = new Uint8Array(length);
    let i = 0;
    for (const b of bytes) {
      buf.set(b, i);
      i += b.length;
    }
    const text = new TextDecoder('utf-8').decode(buf);
    if (
      /(您没有访问当前栏目的权限|访问过于频繁|请完成安全验证|<title[^>]*>[^<]*(?:系统提示|会员登录|统一身份认证|安全验证|验证码|用户登录))/i.test(
        text.slice(0, 14000),
      )
    )
      throw new Failure('restricted');
    return text;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
export function permitted(robots: string, path: string) {
  let agents: string[] = [];
  let rules = false;
  let best = -1;
  let allow = true;
  for (const line of robots.split(/[\r\n]/)) {
    const match = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase(),
      value = match[2].trim();
    if (key === 'user-agent') {
      if (rules) {
        agents = [];
        rules = false;
      }
      agents.push(value.toLowerCase());
      continue;
    }
    if (key !== 'allow' && key !== 'disallow') continue;
    rules = true;
    if (!value || !agents.some((a) => a === '*' || a === agent.toLowerCase())) continue;
    const end = value.endsWith('$');
    const segments = (end ? value.slice(0, -1) : value).split('*');
    let offset = 0,
      ok = true;
    for (const [i, part] of segments.entries()) {
      const at = path.indexOf(part, offset);
      if (at < 0 || (!i && at !== 0)) {
        ok = false;
        break;
      }
      offset = at + part.length;
    }
    if (
      ok &&
      (!end || offset === path.length) &&
      (value.length > best || (value.length === best && key === 'allow'))
    ) {
      best = value.length;
      allow = key === 'allow';
    }
  }
  return allow;
}
export function reconcile(rows: Story[], old: Story[], today: string) {
  const prior = new Map(old.map((x) => [x.url, x]));
  return rows.map((row) => {
    const before = prior.get(row.url);
    if (!before || before.title !== row.title || (row.date && before.date !== row.date)) return row;
    // Do not carry a previously inferred deadline into a changed or stale article.
    const recent = before.checked && before.checked >= addDays(today, -1);
    return {
      ...row,
      date: row.date || before.date,
      ...(recent ? { checked: before.checked, due: before.due } : {}),
    };
  });
}
const target = (r: Story, today: string) =>
  !wxLink(r.url) &&
  (!r.date ||
    (r.date >= addDays(today, -75) &&
      /(?:报名|考试|申请|缴费|申报|选课|征集|竞赛|大赛|招募|推免|评选|提交|报送|截止|夏令营|项目|入选|社会实践)/.test(
        r.title,
      ) &&
      !/(?:公示|名单|成绩|结果|答辩|通过人员|获奖|处分|任免|处理决定|公布|录取)/.test(r.title)));
export async function refresh(base: Feed, opt: Options): Promise<Feed> {
  const now = opt.now ?? Date.now,
    time = now(),
    today = beijingDate(time),
    at = new Date(time).toISOString();
  const keys = new Set(opt.keys);
  const groups = new Map<string, Source[]>();
  for (const c of channels) {
    if (!keys.has(c.id)) continue;
    const v = groups.get(c.host) ?? [];
    v.push(c);
    groups.set(c.host, v);
  }
  if ([...keys].some((k) => !registry.has(k))) throw Error('未登记的通知来源');
  if (opt.signal?.aborted) throw Error('已停止');
  const output: Feed = { v: 1, channels: { ...base.channels } };
  const pause = opt.pause ?? wait;
  const interval = Math.max(1000, opt.interval ?? 1400);
  let done = 0,
    total = keys.size;
  const workers = Math.max(1, Math.min(4, opt.workers ?? 2));
  const queue = Array.from(groups.values());
  async function worker() {
    for (let group = queue.shift(); group; group = queue.shift()) {
      if (opt.signal?.aborted) return;
      const origin = 'https://' + group[0].host + '.dlut.edu.cn';
      let robots = '',
        error: Condition | undefined;
      try {
        robots = await read(origin + '/robots.txt', opt.send, opt.signal, true);
      } catch (e) {
        error = e instanceof Failure ? e.state : 'failed';
      }
      for (const s of group) {
        if (opt.signal?.aborted) return;
        const old = base.channels[s.id];
        try {
          if (error) throw new Failure(error);
          if (!permitted(robots, s.url.slice(origin.length))) throw new Failure('restricted');
          await pause(interval);
          const text = await read(s.url, opt.send, opt.signal);
          const parsed = parseList(s, text, today);
          if (!parsed.length) throw new Failure('layout');
          const rows = reconcile(parsed, old?.rows ?? [], today);
          const candidates = rows
            .filter(
              (r) =>
                target(r, today) &&
                !r.checked &&
                r.url.startsWith(origin + '/') &&
                articleURL(s, r.url) === r.url &&
                permitted(robots, r.url.slice(origin.length)),
            )
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          for (const row of candidates.slice(
            0,
            Math.min(s.host === 'teach' ? 20 : 5, opt.maxDetails ?? 2),
          )) {
            if (opt.signal?.aborted) return;
            await pause(interval);
            try {
              const body = await read(row.url, opt.send, opt.signal);
              const updated = detail(row, body, today);
              if (updated.checked) Object.assign(row, updated);
            } catch (e) {
              if (e instanceof Failure && e.state === 'restricted') break;
            }
          }
          output.channels[s.id] = { rows, at, seen: at, state: 'ok' };
        } catch (e) {
          const state = e instanceof Failure ? e.state : 'failed';
          if (state === 'restricted') error = state;
          output.channels[s.id] = {
            rows: old?.rows ?? [],
            at: old?.seen && old.seen > at ? old.seen : at,
            seen: old?.seen ?? null,
            state,
          };
        }
        opt.onStep?.(s.id, ++done, total, output.channels);
      }
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  if (opt.signal?.aborted) throw Error('已停止');
  return output;
}
