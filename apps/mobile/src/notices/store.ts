import { useSyncExternalStore, useMemo } from 'react';
import {
  checkFeed,
  collect,
  withSaved,
  marked,
  combine,
  defaults,
  preferences,
  storyKey,
  type Feed,
  type Notice,
  type Preferences,
} from '@dut/content/src/notices/model';
import { channels } from '@dut/content/src/notices/sources';
import { subscriptionIds } from '@dut/content/src/notices/actions';
import { readValue, writeValue, send, available } from './local';

export const mirror = process.env.EXPO_PUBLIC_DUT_NOTICE_ORIGIN || '';
let lastMirrorRead = 0;
const key = 'dut-notices:prefs-v1',
  cache = 'dut-notices:feed-v1';
type Store = {
  feed: Feed;
  items: Notice[];
  prefs: Preferences;
  message: string;
  step?: { count: number; total: number };
};
const subscribers = new Set<() => void>();
let current: Store | undefined;
let job: AbortController | undefined;
let bundled: Feed | undefined;

function emit(next: Store) {
  current = next;
  subscribers.forEach((f) => f());
}
function initial() {
  if (current) return current;
  let prefs = defaults(),
    message = '';
  bundled ??= checkFeed(require('@dut/content/src/notices/snapshot.json'));
  let feed = bundled;
  try {
    const data = readValue(key);
    if (data) prefs = preferences(JSON.parse(data));
    const extras = available ? readValue(cache) : null;
    if (extras) feed = combine(feed, checkFeed(JSON.parse(extras)));
  } catch {
    message = '缓存暂时无法读取，仍可查看已收录的通知。';
  }
  current = { feed, items: withSaved(collect(feed), prefs), prefs, message };
  return current;
}
function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
export const useNotices = () => useSyncExternalStore(subscribe, initial, initial);
// A disabled row should not load the entire notice index on cold start.
const emptyItems: Notice[] = [];
const disabled = () => emptyItems;
export const currentNotices = () => initial().items;
export function useNoticeItems(enabled: boolean) {
  const get = enabled ? currentNotices : disabled;
  return useSyncExternalStore(subscribe, get, get);
}
export function useNoticeHistory() {
  const { items, prefs } = useNotices();
  return useMemo(() => {
    const positions = new Map(prefs.read.map((k, i) => [k, i]));
    const rank = (n: Notice) =>
      Math.min(...n.refs.map((r) => positions.get(storyKey(r.row.url)) ?? Infinity));
    return {
      saved: items.filter((n) => marked(n, prefs.saved)),
      read: items
        .filter((n) => rank(n) < Infinity)
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, 30),
    };
  }, [items, prefs]);
}
export function matchNotice(id: string) {
  return initial().items.find((n) => n.key === id || n.refs.some((r) => storyKey(r.row.url) === id));
}
export function searchNotices(q: string, day: string, favorites: boolean) {
  const { filter, initialFilters } =
    require('@dut/content/src/notices/model') as typeof import('@dut/content/src/notices/model');
  const { items, prefs } = initial();
  return filter(items, { ...initialFilters(), q, mode: favorites ? '已收藏' : '最新' }, prefs, day);
}
export function updatePrefs(p: Preferences) {
  const value = initial(),
    prefs = preferences(p);
  try {
    writeValue(key, JSON.stringify(prefs));
    emit({
      ...value,
      prefs,
      items: value.items.some((n) => n.archived)
        ? value.items.filter((n) => !n.archived || marked(n, prefs.saved))
        : value.items,
    });
    return true;
  } catch {
    emit({ ...value, message: '未能保存通知偏好，请检查本机存储。' });
    return false;
  }
}
export function cancel() {
  job?.abort();
  job = undefined;
  if (current?.step) emit({ ...current, step: undefined, message: '已停止更新。原有通知仍可查看。' });
}
export function clearMarks(field: 'read' | 'saved') {
  const state = initial();
  if (state.prefs[field].length && !updatePrefs({ ...state.prefs, [field]: [] }))
    throw Error('清除通知记录失败');
}
export function clearNotices() {
  cancel();
  lastMirrorRead = 0;
  writeValue(key, null);
  if (available) writeValue(cache, null);
  if (current && bundled)
    emit({ feed: bundled, items: collect(bundled), prefs: defaults(), message: '' });
}
export async function sync(scope: 'auto' | 'picked' | 'all', faculty: string | null) {
  if (job || !available) return;
  const state = initial();
  if (scope === 'auto' && !state.prefs.auto) return;
  if (mirror) {
    if (scope === 'auto' && Date.now() - lastMirrorRead < 600000) return;
    const owner = new AbortController();
    job = owner;
    lastMirrorRead = Date.now();
    emit({ ...state, step: { count: 0, total: 1 }, message: '' });
    try {
      const { readPublished } =
        require('@dut/content/src/notices/endpoint') as typeof import('@dut/content/src/notices/endpoint');
      const { feed, refreshing, failed } = await readPublished(mirror, state.feed, send, owner.signal);
      if (job !== owner) return;
      const items = collect(feed);
      let message = refreshing
        ? '服务正在更新校方列表，先展示现有记录。'
        : failed
          ? '服务本轮更新失败，保留上次记录。'
          : '已读取共享索引 · ' + items.length + ' 条公开通知';
      try {
        writeValue(cache, JSON.stringify(feed));
      } catch {
        message += ' 本次结果仅在当前会话有效。';
      }
      emit({ ...initial(), feed, items: withSaved(items, initial().prefs), message, step: undefined });
    } catch {
      if (job === owner)
        emit({ ...initial(), step: undefined, message: '暂时无法获取共享索引，保留上次的通知。' });
    } finally {
      if (owner === job) job = undefined;
    }
    return;
  }
  const module =
    require('@dut/content/src/notices/refresh') as typeof import('@dut/content/src/notices/refresh');
  const ids = scope === 'all' ? channels.map((s) => s.id) : subscriptionIds(state.prefs, faculty || '');
  const keys =
    scope === 'auto'
      ? module.dueChannels(state.feed, ids, Date.now())
      : ids.filter((k) => {
          const last = state.feed.channels[k];
          return (
            !last ||
            last.at === bundled?.channels[k]?.at ||
            Date.parse(last.at) > Date.now() ||
            Date.now() - Date.parse(last.at) > 60000
          );
        });
  if (!keys.length) {
    if (scope !== 'auto') emit({ ...state, message: '这些栏目刚刚更新过，请稍后再试。' });
    return;
  }
  const owner = new AbortController();
  job = owner;
  emit({ ...state, step: { count: 0, total: keys.length }, message: '' });
  try {
    const fresh = await module.refresh(state.feed, {
      send,
      keys,
      workers: 2,
      maxDetails: 2,
      interval: 1200,
      signal: owner.signal,
      onStep: (_, count, total) => {
        if (job === owner) emit({ ...initial(), step: { count, total } });
      },
    });
    if (job !== owner) return;
    const feed = checkFeed(fresh);
    const success = keys.filter((k) => feed.channels[k]?.state === 'ok').length;
    const items = collect(feed);
    const before = new Set(state.items.map((n) => n.key));
    const added = items.filter((n) => !before.has(n.key)).length;
    let message = success
      ? '更新 ' + success + ' / ' + keys.length + ' 个栏目，新增 ' + added + ' 条。'
      : '未取得新列表，请检查网络。';
    if (success < keys.length) message += ' 部分来源保留上次记录。';
    try {
      writeValue(cache, JSON.stringify(feed));
    } catch {
      message += ' 本次结果仅在当前会话有效。';
    }
    emit({ ...initial(), feed, items: withSaved(items, initial().prefs), message, step: undefined });
  } catch {
    if (job === owner)
      emit({ ...initial(), step: undefined, message: '暂时无法完成更新，已保留原有通知。' });
  } finally {
    if (job === owner) job = undefined;
  }
}
