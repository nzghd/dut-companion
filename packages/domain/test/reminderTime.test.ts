import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBeijingClock, parseBeijingTime } from '../src/reminderTime';
import { beijingDate } from '../src/dates';

test('北京时间按用户选定的分钟往返，跨日、跨年和闰日不依赖本机时区', () => {
  for (const [date, time, utc] of [
    ['2027-01-01', '00:00', '2026-12-31T16:00:00Z'],
    ['2028-02-29', '23:59', '2028-02-29T15:59:00Z'],
    ['2026-12-27', '08:02', '2026-12-27T00:02:00Z'],
    ['1970-01-01', '07:59', '1969-12-31T23:59:00Z'],
  ]) {
    const instant = parseBeijingTime(date, time);
    assert.equal(instant, Date.parse(utc));
    assert.equal(beijingDate(instant), date);
    assert.equal(formatBeijingClock(instant + 59999), time);
  }
});

test('缺失时间、虚构日期和非法时分不能被自动修正为提醒', () => {
  for (const bad of ['', '24:00', '10:60', '00:001', '1:19', ' 02:04', '23:59Z']) {
    assert.ok(Number.isNaN(parseBeijingTime('2026-12-31', bad)));
  }
  assert.ok(Number.isNaN(parseBeijingTime('2027-02-29', '08:00')));
  assert.throws(() => formatBeijingClock(Infinity), RangeError);
});
