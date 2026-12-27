import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NotificationRequestInput } from 'expo-notifications';
import { expoScheduler } from '../../src/data/expoScheduler';
import { initialSnapshot, planRepository } from '../../src/data/repository';
import { notificationId } from '../../src/data/notificationId';

const when = Date.parse('2026-12-30T15:35:00+08:00');
const clock = { now: () => when - 60_000 };
const alarm = (id: string, at: number, legacy = false): NotificationRequestInput => ({
  identifier: notificationId(id, legacy ? null : at),
  content: { data: { plannedAt: String(at) } },
  trigger: { type: 'date', date: at } as NotificationRequestInput['trigger'],
});

// Verify the adapter contract separately from device tests. No native module is loaded in Node.
function simulatedApi() {
  const queue = new Map<string, NotificationRequestInput>();
  const tray = new Map<string, NotificationRequestInput>();
  const events: string[] = [];
  let deliver: ((e: { request: { identifier: string } }) => void) | undefined;
  const controls = {
    allowed: false,
    blockedChannel: false,
    canAskAgain: true,
    ios: undefined as
      undefined | { status: number; allowsAlert: boolean; allowsDisplayInNotificationCenter: boolean },
    unexpectedId: false,
  };
  const permissions = () => ({
    granted: controls.allowed,
    canAskAgain: controls.canAskAgain,
    ios: controls.ios,
  });
  const stub = {
    AndroidImportance: { DEFAULT: 5, NONE: 2 },
    AndroidNotificationVisibility: { PRIVATE: 2 },
    IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
    setNotificationHandler: () => events.push('handler'),
    addNotificationReceivedListener(listener: typeof deliver) {
      deliver = listener;
      return {
        remove: () => {
          deliver = undefined;
        },
      };
    },
    async getPermissionsAsync() {
      events.push('getPermissions');
      return permissions();
    },
    async requestPermissionsAsync() {
      events.push('requestPermissions');
      controls.allowed = true;
      return permissions();
    },
    async getNotificationChannelAsync() {
      return { importance: controls.blockedChannel ? 2 : 5 };
    },
    async setNotificationChannelAsync(id: string) {
      events.push('channel:' + id);
    },
    async scheduleNotificationAsync(request: NotificationRequestInput) {
      const id = controls.unexpectedId ? 'different-id' : request.identifier!;
      queue.set(id, request);
      events.push('scheduled:' + id);
      return id;
    },
    async cancelScheduledNotificationAsync(id: string) {
      queue.delete(id);
      events.push('cancelled:' + id);
    },
    async dismissNotificationAsync(id: string) {
      tray.delete(id);
      events.push('dismissed:' + id);
    },
    async getPresentedNotificationsAsync() {
      return Array.from(tray.values(), (request) => ({ request }));
    },
    async getAllScheduledNotificationsAsync() {
      return Array.from(queue.values());
    },
  };
  return {
    api: stub as unknown as Parameters<typeof expoScheduler>[0],
    queue,
    tray,
    events,
    controls,
    fire: (request: NotificationRequestInput) =>
      deliver?.({ request: { ...request, identifier: request.identifier! } }),
  };
}

test('M3 A10 Expo Android adapter (mock): channel before prompt, explicit consent, one date trigger and scoped removal', async () => {
  const { api, queue, events, controls, fire } = simulatedApi();
  const scheduler = expoScheduler(api, 'android');
  assert.equal(scheduler.renewOnLaunch, true);
  let deliveries = 0;
  const stop = scheduler.onReminderDelivered!(() => {
    deliveries++;
  });
  fire({ ...alarm('p-1', when), identifier: 'unrelated' });
  fire(alarm('p-1', when, true));
  stop();
  fire(alarm('p-2', when));
  assert.equal(deliveries, 1);
  assert.equal(await scheduler.permission(false), 'denied');
  assert.ok(!events.includes('requestPermissions'));
  assert.equal(await scheduler.permission(true), 'granted');
  assert.ok(events.indexOf('channel:personal-plans') < events.indexOf('requestPermissions'));
  controls.blockedChannel = true;
  assert.equal(await scheduler.permission(true), 'denied');
  controls.blockedChannel = false;
  await scheduler.schedule('p-1', when);
  const key = 'dut-plan-p-1@' + when;
  const request = queue.get(key)!;
  assert.deepEqual(request.trigger, { type: 'date', date: when, channelId: 'personal-plans' });
  assert.deepEqual(request.content.data, { plannedAt: String(when) });
  assert.equal(request.content.body, '有一项计划待查看，请打开日历核对。');
  queue.set('unrelated', { identifier: 'unrelated', content: {}, trigger: null });
  assert.deepEqual(await scheduler.pending(), new Map([['p-1', when]]));
  await scheduler.cancel('p-1');
  assert.deepEqual(events.slice(-2), ['cancelled:' + key, 'dismissed:' + key]);
  assert.deepEqual([...queue.keys()], ['unrelated']);
  controls.unexpectedId = true;
  await assert.rejects(scheduler.schedule('p-1', when), /编号/);
  assert.deepEqual([...queue.keys()], ['unrelated']);
});

test('M3 A10 Expo iOS adapter (mock): respect disabled alerts, provisional delivery, and date trigger without Android channel', async () => {
  const { api, queue, events, controls } = simulatedApi();
  const scheduler = expoScheduler(api, 'ios');
  assert.equal(scheduler.renewOnLaunch, false);
  controls.canAskAgain = false;
  assert.equal(await scheduler.permission(true), 'denied');
  controls.ios = { status: 3, allowsAlert: false, allowsDisplayInNotificationCenter: true };
  assert.equal(await scheduler.permission(true), 'granted');
  await scheduler.schedule('p-2', when);
  assert.deepEqual(queue.get('dut-plan-p-2@' + when)!.trigger, { type: 'date', date: when });
  controls.ios.allowsDisplayInNotificationCenter = false;
  assert.equal(await scheduler.permission(false), 'denied');
  assert.ok(!events.some((e) => e.startsWith('channel:') || e === 'requestPermissions'));
});

test('M4 A10 Expo mock: remove duplicate slots, repair mismatched triggers and migrate legacy identifiers without affecting foreign notifications', async () => {
  const { api, queue, tray, controls, events } = simulatedApi();
  controls.allowed = true;
  const scheduler = expoScheduler(api, 'ios', clock);
  let state = initialSnapshot();
  const repo = planRepository(
    {
      load: () => state,
      commit: (_, next) => {
        state = next;
      },
    },
    clock,
    scheduler,
  );
  const [task] = (await repo.dispatch({ type: 'add', task: { title: '核对材料', remindAt: when } }))
    .tasks;
  const id = task.id;
  const updatedAt = when + 60_000;
  const oldKey = notificationId(id, when);
  const newKey = notificationId(id, updatedAt);
  assert.deepEqual([...queue.keys()], [oldKey]);
  await repo.dispatch({ type: 'edit', id, title: task.title, date: null, remindAt: updatedAt });
  assert.notEqual(newKey, oldKey);
  assert.deepEqual([...queue.keys()], [newKey]);
  const unrelated = { ...alarm(id, when), identifier: 'another-feature-' + id };
  queue.set(unrelated.identifier, unrelated);
  tray.set(unrelated.identifier, unrelated);
  const legacy = alarm(id, updatedAt, true);
  const obsolete = alarm(id, when - 10_000);
  const orphan = alarm('p-orphan', when);
  queue.set(legacy.identifier!, legacy);
  queue.set(obsolete.identifier!, obsolete);
  tray.set(oldKey, alarm(id, when));
  tray.set(orphan.identifier!, orphan);
  assert.equal((await scheduler.pending()).get(id), null);
  await repo.dispatch({ type: 'reconcile' });
  assert.deepEqual([...queue.keys()].sort(), [newKey, unrelated.identifier].sort());
  assert.deepEqual([...tray.keys()], [unrelated.identifier]);
  assert.ok(events.includes('cancelled:' + legacy.identifier));
  assert.ok(events.includes('cancelled:' + obsolete.identifier));
  assert.ok(events.includes('dismissed:' + oldKey));
  assert.equal(
    events.some((e) => e.includes(unrelated.identifier)),
    false,
  );
  const count = events.filter((e) => e.startsWith('scheduled:')).length;
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(events.filter((e) => e.startsWith('scheduled:')).length, count);
  queue.set(newKey, { ...alarm(id, updatedAt), trigger: alarm(id, when).trigger });
  await repo.dispatch({ type: 'reconcile' });
  assert.deepEqual(queue.get(newKey)?.trigger, { type: 'date', date: updatedAt });
  queue.delete(newKey);
  queue.set(legacy.identifier!, legacy);
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(queue.has(legacy.identifier!), false);
  assert.equal(queue.has(newKey), true);
  queue.set(newKey, { ...alarm(id, updatedAt), content: { data: { plannedAt: String(when) } } });
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(queue.get(newKey)?.content.data?.plannedAt, String(updatedAt));
  await repo.dispatch({ type: 'clear', section: 'all' });
  assert.deepEqual([...queue.keys()], [unrelated.identifier]);
  assert.deepEqual([...tray.keys()], [unrelated.identifier]);
});

test('M4 A10 Expo mock: keep a matching delivered notification available until completion and dismiss it afterwards', async () => {
  const { api, queue, tray, controls } = simulatedApi();
  controls.allowed = true;
  let now = clock.now();
  const time = { now: () => now };
  const scheduler = expoScheduler(api, 'android', time);
  let state = initialSnapshot();
  const repo = planRepository(
    {
      load: () => state,
      commit: (_, next) => {
        state = next;
      },
    },
    time,
    scheduler,
  );
  const [task] = (await repo.dispatch({ type: 'add', task: { title: '查阅指南', remindAt: when } }))
    .tasks;
  const key = notificationId(task.id, when);
  now = when + 1000;
  tray.set(key, queue.get(key)!);
  await repo.dispatch({ type: 'reconcile' });
  assert.ok(tray.has(key), 'the same alert in both OS responses must not be instantly dismissed');
  queue.clear();
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(repo.read().tasks[0].reminderStatus, 'elapsed');
  assert.ok(tray.has(key));
  await repo.dispatch({ type: 'done', id: task.id, done: true });
  assert.equal(tray.size, 0);
  assert.equal(queue.size, 0);
});
