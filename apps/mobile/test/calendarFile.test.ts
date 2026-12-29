import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarFile, previousEvening } from '../src/platform/calendarFile';
const nonce = '1234567890abcdef';
const now = Date.parse('2026-12-28T02:17:00Z');
const task = { title: '复习线代', date: '2026-12-29', remindAt: null };
test('前一晚的可选提醒保留全天日期，按北京时间跨年，过期或已有时间不替换', () => {
  const plan = { ...task, date: '2027-01-01' };
  const at = Date.parse('2026-12-31T19:00:00+08:00');
  const ics = calendarFile(plan, now, nonce, 'previous-evening');
  assert.equal(previousEvening(plan, now), at);
  assert.match(ics, /DTSTART;VALUE=DATE:20270101\r\n/);
  assert.match(ics, /TRIGGER;VALUE=DATE-TIME:20261231T110000Z\r\n/);
  assert.equal((ics.match(/BEGIN:VALARM/g) || []).length, 1);
  assert.equal(plan.remindAt, null);
  assert.equal(previousEvening(plan, at), null);
  assert.equal(previousEvening({ ...plan, remindAt: at + 5 }, now), null);
  assert.equal(previousEvening({ ...plan, date: null }, now), null);
  assert.throws(() => calendarFile(plan, at, nonce, 'previous-evening'));
  assert.throws(() => calendarFile({ ...plan, remindAt: at }, now, nonce, 'previous-evening'));
});
test('all-day calendar entry preserves personal date and omits alarms', () => {
  const result = calendarFile(task, now, nonce);
  assert.match(result, /\r\nDTSTART;VALUE=DATE:20261229\r\n/);
  assert.match(result, /DTSTAMP:20261228T021700Z/);
  assert.doesNotMatch(result, /VALARM|ATTENDEE|ORGANIZER/);
  assert.ok(result.endsWith('END:VCALENDAR\r\n'));
  assert.throws(() => calendarFile({ ...task, date: null }, now, nonce));
  assert.throws(() => calendarFile({ ...task, date: '2026-02-30' }, now, nonce));
});
test('time in UTC matches the chosen alarm even when the personal date differs', () => {
  const at = Date.parse('2026-12-28T16:30:00+08:00');
  const result = calendarFile({ ...task, remindAt: at }, now, nonce);
  assert.ok(result.includes('DTSTART:20261228T083000Z\r\n'));
  assert.ok(result.includes('TRIGGER:PT0S\r\n'));
  assert.doesNotMatch(calendarFile({ ...task, date: null, remindAt: at }, at, nonce), /VALARM/);
});
test('event escapes delimiters, blocks injected fields and folds UTF-8 safely', () => {
  const title = '线性代数🧮'.repeat(12) + ',;\\\r\nATTENDEE:test';
  const result = calendarFile({ ...task, title }, now, nonce);
  for (const line of result.split('\r\n')) assert(Buffer.byteLength(line) <= 75);
  const flat = result.replace(/\r\n /g, '');
  assert.doesNotMatch(flat, /\r\nATTENDEE:/);
  assert.ok(flat.includes('线性代数🧮'.repeat(12) + '\\,\\;\\\\\\nATTENDEE:test'));
  assert.throws(() => calendarFile(task, now, nonce + '\r\nX-TEST:no'));
});
