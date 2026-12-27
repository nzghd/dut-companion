import assert from 'node:assert/strict';
import { test } from 'node:test';
import { notificationId, readTap } from '../../src/data/notificationId';
import { createReminderOpener } from '../../src/data/notificationResponse';
import { onOpenReminder as onWeb } from '../../src/data/notificationOpen.web';

const now = Date.parse('2026-12-27T12:00:00+08:00');
const action = 'expo.modules.notifications.actions.DEFAULT';
function tap(id: string, at = now, legacy = false) {
  return {
    actionIdentifier: action,
    notification: {
      request: {
        identifier: notificationId(id, legacy ? null : at),
        trigger: { type: 'date', value: at, repeats: false },
        content: { data: { plannedAt: String(at) } },
      },
    },
  };
}

function harness(initial: unknown) {
  let last = initial;
  let removed = 0,
    cleared = 0;
  let blocked = false;
  let fire: (response: unknown) => void = () => {};
  const api = {
    DEFAULT_ACTION_IDENTIFIER: action,
    addNotificationResponseReceivedListener(fn: typeof fire) {
      fire = fn;
      return {
        remove: () => {
          removed++;
        },
      };
    },
    getLastNotificationResponse: () => last,
    clearLastNotificationResponse: () => {
      if (blocked) throw new Error('not available');
      cleared++;
      last = null;
    },
  };
  return {
    subscribe: createReminderOpener(api as unknown as Parameters<typeof createReminderOpener>[0]),
    emit(response: unknown) {
      fire(response);
    },
    setLast(response: unknown) {
      last = response;
    },
    preventClear() {
      blocked = true;
    },
    counts() {
      return { removed, cleared };
    },
  };
}

test('M4 A10 notification tap (mock): cold start, hot tap, upgraded legacy, iOS response, changed date, listener cleanup and duplicate suppression', () => {
  const cold = tap('p-cold');
  const h = harness(cold);
  const opened: string[] = [];
  const stop = h.subscribe((id) => opened.push(id));
  assert.deepEqual(opened, ['p-cold']);
  assert.equal(h.counts().cleared, 1);
  h.emit(cold);
  h.emit(tap('p-cold', now, true));
  assert.deepEqual(opened, ['p-cold']);
  const newer = tap('p-cold', now + 1000);
  h.setLast(newer);
  h.emit(newer);
  h.emit(newer);
  h.emit(tap('p-legacy', now, true));
  const ios = tap('p-ios');
  h.emit({
    ...ios,
    notification: {
      request: {
        ...ios.notification.request,
        trigger: { type: 'timeInterval', seconds: 300, repeats: false },
      },
    },
  });
  assert.deepEqual(opened, ['p-cold', 'p-cold', 'p-legacy', 'p-ios']);
  stop();
  stop();
  h.emit(tap('p-after-stop'));
  assert.equal(opened.length, 4);
  assert.deepEqual(h.counts(), { cleared: 2, removed: 1 });
});

test('M4 A10/A11 notification tap (mock): reject unrelated, remote, malformed or extra payloads without navigating or clearing another response', () => {
  const trusted = tap('p-local');
  const request = trusted.notification.request;
  const other = {
    ...trusted,
    notification: { request: { ...request, identifier: 'other-feature-id' } },
  };
  const h = harness(other);
  const opened: string[] = [];
  const stop = h.subscribe((id) => opened.push(id));
  for (const bad of [
    null,
    42,
    'https://invalid.example/',
    {},
    [],
    { ...trusted, actionIdentifier: 'open-url' },
    ...[
      { ...request, identifier: 'dut-plan-../bad' },
      { ...request, identifier: 'dut-plan-p-local@Infinity' },
      { ...request, identifier: 'dut-plan-p-local@' + (now + 1) },
      { ...request, identifier: 'dut-plan-p-local@0' + now },
      { ...request, trigger: { type: 'push' } },
      { ...request, trigger: { type: 'date' } },
      { ...request, trigger: { type: 'timeInterval', seconds: 0 } },
      { ...request, trigger: { type: 'date', value: now - 1 } },
      { ...request, trigger: { type: 'date', repeats: true } },
      { ...request, trigger: { type: 'timeInterval', repeats: 'false' } },
      { ...request, content: { data: { plannedAt: now, url: 'https://invalid.example/' } } },
      { ...request, content: { data: { plannedAt: now, taskId: 'p-other' } } },
      { ...request, content: { data: { plannedAt: 'invalid' } } },
      { ...request, content: null },
      null,
    ].map((request) => ({ actionIdentifier: action, notification: { request } })),
  ])
    h.emit(bad);
  assert.deepEqual(opened, []);
  h.emit(trusted);
  assert.deepEqual(opened, ['p-local']);
  assert.equal(h.counts().cleared, 0);
  assert.throws(() => notificationId('../bad', now));
  assert.throws(() => notificationId('p-x', Number.MAX_SAFE_INTEGER));
  assert.equal(readTap(other, action), null);
  stop();
});

test('M4 notification tap (mock): unavailable clearing API and repeated subscriptions cannot replay the same click; Web is a no-op', () => {
  const cold = tap('p-existing');
  const h = harness(cold);
  h.preventClear();
  const opened: string[] = [];
  h.subscribe((id) => opened.push(id))();
  const stop = h.subscribe((id) => opened.push(id));
  h.emit(cold);
  stop();
  onWeb((id) => opened.push(id))();
  assert.deepEqual(opened, ['p-existing']);
  assert.equal(h.counts().removed, 2);
});

test('M4 notification tap: prefer a just-received interaction over a stale startup response', () => {
  const opened: string[] = [];
  const api = {
    DEFAULT_ACTION_IDENTIFIER: action,
    addNotificationResponseReceivedListener(fn: (value: unknown) => void) {
      fn(tap('p-latest'));
      return { remove() {} };
    },
    getLastNotificationResponse: () => tap('p-older'),
    clearLastNotificationResponse: () => assert.fail('may not clear a different response'),
  };
  const subscribe = createReminderOpener(api as unknown as Parameters<typeof createReminderOpener>[0]);
  subscribe((id) => opened.push(id))();
  assert.deepEqual(opened, ['p-latest']);
});
