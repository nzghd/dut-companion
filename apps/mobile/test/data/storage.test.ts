import { defaults } from '../../src/competitions/model';
import { readPolicy } from '../../src/competitions/policy';
import { findContest, contestTask } from '../../src/competitions/catalogue';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import seed from '../../../../packages/content/dut-campus.seed.json';
import { browserStore, webRepository } from '../../src/data/create.web';
import { initialSnapshot, planRepository } from '../../src/data/repository';
import { schemaV1, sqliteStore, type Database } from '../../src/data/sqlite';
import { ReminderCancellationError, type ReminderScheduler } from '../../src/data/reminders';
import type { TaskInput } from '../../src/data/types';

function port(db: DatabaseSync): Database {
  return {
    execSync: (sql) => db.exec(sql),
    runSync: (sql, ...args) => db.prepare(sql).run(...args),
    getAllSync: <T>(sql: string) => db.prepare(sql).all() as T[],
    withTransactionSync(work) {
      db.exec('BEGIN');
      try {
        work();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

const clock = { now: () => Date.parse('2026-12-27T09:00:00+08:00') };
const mcm = seed.sources.find((s) => s.id === 'mcm27')!;
const actions: TaskInput[] = seed.deadlines
  .filter((d) => d.sourceId === mcm.id)
  .map((d) => ({
    title: d.title,
    sourceId: mcm.id,
    sourceTitle: mcm.title,
    sourceDate: d.deadlineDate,
    actionId: d.id,
    date: d.deadlineDate,
    origin: 'source:' + mcm.id,
  }));

function fileDatabase(t: TestContext, scheduler?: ReminderScheduler) {
  const path = fileURLToPath(
    new URL('../../../../docs/evidence/storage-' + randomUUID() + '.sqlite', import.meta.url),
  );
  let db = new DatabaseSync(path);
  t.after(() => {
    db.close();
    unlinkSync(path);
  });
  return {
    get db() {
      return db;
    },
    open() {
      return planRepository(sqliteStore(port(db)), clock, scheduler);
    },
    reopen() {
      db.close();
      db = new DatabaseSync(path);
      return this.open();
    },
  };
}

test('M1 A01/A03/A04 SQLite: two independent MCM actions survive close, reopen, undo and campus changes', async (t) => {
  const session = fileDatabase(t);
  let repo = session.open();
  const restart = () => (repo = session.reopen()).read();

  assert.deepEqual(repo.read(), initialSnapshot());
  await repo.dispatch({
    type: 'profile',
    profile: { campus: 'lingshui', cohort: null, faculty: null },
  });
  await repo.dispatch({ type: 'favorite', key: 'source:mcm27', value: true });
  await repo.dispatch({ type: 'visit', key: 'source:mcm27' });
  assert.equal(actions.length, 2);
  await Promise.all(
    actions.flatMap((task) => Array.from({ length: 10 }, () => repo.dispatch({ type: 'add', task }))),
  );
  const saved = restart();
  assert.deepEqual(saved.favorites, ['source:mcm27']);
  assert.deepEqual(saved.recent, saved.favorites);
  assert.equal(saved.profile.campus, 'lingshui');
  assert.equal(saved.onboarded, true);
  assert.equal(saved.tasks.length, 2);
  assert.deepEqual(saved.tasks.map((t) => t.actionId).sort(), ['mcm27-pay', 'mcm27-register']);
  assert.ok(
    saved.tasks.every(
      (task) => task.date === '2026-12-31' && task.sourceDate === task.date && task.remindAt === null,
    ),
  );
  assert.ok(
    saved.tasks.every((task) => task.sourceTitle === mcm.title && task.origin === 'source:mcm27'),
  );
  const { id } = saved.tasks[0];
  assert.notEqual(id, saved.tasks[1].id);
  await repo.dispatch({ type: 'done', id, done: true });
  await repo.dispatch({ type: 'done', id, done: true });
  assert.deepEqual(
    restart().tasks.map((task) => task.done),
    [true, false],
  );
  await repo.dispatch({ type: 'done', id, done: false });
  await repo.dispatch({ type: 'done', id, done: false });
  await repo.dispatch({ type: 'profile', profile: { ...saved.profile, campus: 'kaifaqu' } });
  await repo.dispatch({ type: 'favorite', key: 'source:mcm27', value: false });
  const updated = restart();
  assert.equal(updated.profile.campus, 'kaifaqu');
  assert.deepEqual(updated.tasks, saved.tasks);
  assert.deepEqual(updated.favorites, []);
  assert.throws(
    () =>
      session.db.exec(
        "INSERT INTO tasks (id, title, done, reminderStatus, sourceId, actionId) VALUES ('bad', 'duplicate', 0, 'none', 'mcm27', 'mcm27-register')",
      ),
    /UNIQUE/,
  );
  assert.equal(restart().tasks.length, 2);
});

test('M1 A01 SQLite: skipped profile, identical manual titles and invalid updates do not corrupt saved data', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const repo = planRepository(sqliteStore(port(db)), clock);
  const title = "复习'线代'； SELECT 1";
  await repo.dispatch({ type: 'profile', profile: initialSnapshot().profile });
  await repo.dispatch({ type: 'add', task: { title } });
  await repo.dispatch({ type: 'add', task: { title } });
  await assert.rejects(repo.dispatch({ type: 'add', task: { title: '   ' } }));
  await assert.rejects(repo.dispatch({ type: 'add', task: { title, date: '2026-02-29' } }));
  await assert.rejects(repo.dispatch({ type: 'add', task: { title, sourceId: 'mcm27' } }));
  const before = repo.read();
  assert.equal(before.onboarded, true);
  assert.equal(before.profile.campus, 'unknown');
  assert.equal(before.tasks.length, 2);
  assert.ok(before.tasks.every((task) => task.title === title && task.date === null));
  assert.notEqual(before.tasks[0].id, before.tasks[1].id);
  const edited = await repo.dispatch({
    type: 'edit',
    id: before.tasks[0].id,
    title: '改期',
    date: '2026-12-30',
  });
  assert.deepEqual(repo.read(), edited);
});

test('M1 Web fallback: app reload, stable duplicate prevention, storage failure recovery and preservation of future data', async () => {
  let value: string | null = null;
  let fail = false;
  const open = () =>
    planRepository(
      browserStore({
        getItem: () => value,
        setItem: (_, input) => {
          if (fail) throw new Error('quota');
          value = input;
        },
      }),
      clock,
    );
  const repo = open();
  await repo.dispatch({ type: 'add', task: actions[0] });
  await repo.dispatch({ type: 'add', task: actions[0] });
  fail = true;
  await assert.rejects(repo.dispatch({ type: 'add', task: actions[1] }), /quota/);
  assert.equal(open().read().tasks.length, 1);
  fail = false;
  await repo.dispatch({ type: 'add', task: actions[1] });
  assert.equal(open().read().tasks.length, 2);
  const future = JSON.stringify({ version: 100, state: repo.read() });
  value = future;
  await assert.rejects(open().dispatch({ type: 'clear', section: 'all' }));
  assert.equal(value, future);
});

test('Standalone preview starts light, keeps personal data and respects explicit theme changes', async () => {
  let value: string | null = null;
  const storage = {
    getItem: () => value,
    setItem: (_: string, body: string) => {
      value = body;
    },
  };
  const open = () => webRepository(storage, true);
  assert.equal(webRepository(storage).read().theme, 'system');
  assert.equal(open().read().theme, 'light');
  const old = webRepository(storage);
  await old.dispatch({ type: 'profile', profile: { campus: 'lingshui', faculty: null, cohort: null } });
  await old.dispatch({ type: 'add', task: actions[0] });
  const saved = old.read();
  assert.deepEqual(open().read(), { ...saved, theme: 'light' });
  assert.deepEqual(old.read(), saved);
  await old.dispatch({ type: 'theme', theme: 'dark' });
  assert.equal(open().read().theme, 'dark');
  for (const theme of ['light', 'system', 'dark'] as const) {
    await open().dispatch({ type: 'theme', theme });
    assert.deepEqual(open().read(), { ...saved, theme });
  }
  const after = await open().dispatch({ type: 'clear', section: 'profile' });
  assert.equal(after.theme, 'light');
  assert.deepEqual(open().read(), after);
  assert.deepEqual(after.tasks, saved.tasks);
  assert.equal((await open().dispatch({ type: 'clear', section: 'all' })).theme, 'light');
  assert.deepEqual(open().read(), { ...initialSnapshot(), theme: 'light' });
});

test('M2 A13 SQLite: all 7 guides, 21 independent checks, per-guide resume positions and separate plan progress', async (t) => {
  const session = fileDatabase(t);
  let repo = session.open();
  const expectedSteps = new Set<string>();
  const expectedCursors: Record<string, string> = {};
  assert.equal(seed.guides.length, 7);
  for (const guide of seed.guides) {
    for (const step of guide.steps) {
      const mark = { type: 'step' as const, guideId: guide.id, stepId: step.id, done: true };
      await Promise.all([repo.dispatch(mark), repo.dispatch(mark)]);
      expectedSteps.add(step.id);
      expectedCursors[guide.id] = step.id;
      const action = {
        title: step.task,
        origin: 'guide:' + guide.id,
        sourceTitle: guide.title,
        sourceId: 'guide:' + guide.id,
        actionId: step.id,
      };
      await repo.dispatch({ type: 'add', task: action });
      await repo.dispatch({ type: 'add', task: action });
    }
  }
  repo = session.reopen();
  const complete = repo.read();
  assert.equal(complete.steps.length, 21);
  assert.deepEqual(new Set(complete.steps), expectedSteps);
  assert.deepEqual(complete.cursors, expectedCursors);
  assert.equal(complete.tasks.length, 21);
  assert.ok(complete.tasks.every((task) => !task.done && !task.date));
  for (const guide of seed.guides) {
    const [first, second] = guide.steps;
    await repo.dispatch({ type: 'step', guideId: guide.id, stepId: first.id, done: false });
    expectedSteps.delete(first.id);
    await repo.dispatch({ type: 'cursor', guideId: guide.id, stepId: second.id });
    expectedCursors[guide.id] = second.id;
  }
  repo = session.reopen();
  const resumed = repo.read();
  assert.equal(resumed.steps.length, 14);
  assert.deepEqual(new Set(resumed.steps), expectedSteps);
  assert.deepEqual(resumed.cursors, expectedCursors);
  assert.deepEqual(resumed.tasks, complete.tasks);
  for (const guide of seed.guides) {
    for (const step of guide.steps.slice(1)) {
      await repo.dispatch({ type: 'step', guideId: guide.id, stepId: step.id, done: false });
      expectedSteps.delete(step.id);
      assert.deepEqual(new Set(repo.read().steps), expectedSteps);
    }
  }
  assert.deepEqual(session.reopen().read().steps, []);
});

test('M2 A09/A13 SQLite: four courses retain favorites when private file records are removed; reading order survives restart', async (t) => {
  const session = fileDatabase(t);
  let repo = session.open();
  const courseIds = seed.courses.map((c) => c.id);
  assert.equal(courseIds.length, 4);
  for (const courseId of courseIds) {
    const key = 'course:' + courseId;
    await repo.dispatch({ type: 'favorite', key, value: true });
    await repo.dispatch({ type: 'visit', key });
    await repo.dispatch({ type: 'file', courseId, saved: true });
    await repo.dispatch({ type: 'file', courseId, saved: true });
  }
  await repo.dispatch({ type: 'visit', key: 'course:linear' });
  repo = session.reopen();
  const stored = repo.read();
  assert.deepEqual(stored.files, [...courseIds].reverse());
  assert.deepEqual(
    stored.favorites,
    [...courseIds].reverse().map((id) => 'course:' + id),
  );
  assert.deepEqual(stored.recent, ['course:linear', 'course:physics', 'course:net', 'course:os']);
  await repo.dispatch({ type: 'file', courseId: 'linear', saved: false });
  repo = session.reopen();
  assert.deepEqual(repo.read(), { ...stored, files: stored.files.filter((id) => id !== 'linear') });
  for (const item of seed.sources) await repo.dispatch({ type: 'visit', key: 'source:' + item.id });
  for (const item of seed.guides) await repo.dispatch({ type: 'visit', key: 'guide:' + item.id });
  await repo.dispatch({ type: 'visit', key: 'source:welcome' });
  const recent = session.reopen().read().recent;
  assert.equal(recent[0], 'source:welcome');
  assert.equal(recent.length, 30);
  assert.equal(new Set(recent).size, 30);
  assert.ok(!recent.includes('course:linear'));
});

class TestScheduler implements ReminderScheduler {
  renewOnLaunch = false;
  access: 'granted' | 'denied' | 'unavailable' = 'granted';
  fail: 'permission' | 'pending' | 'schedule' | null = null;
  failCancelId = '';
  queue = new Map<string, number>();
  prompts: boolean[] = [];
  actions: string[] = [];
  async permission(ask: boolean) {
    this.prompts.push(ask);
    if (this.fail === 'permission') throw new Error('permission unavailable');
    return this.access;
  }
  async pending() {
    if (this.fail === 'pending') throw new Error('queue unavailable');
    return new Map(this.queue);
  }
  async schedule(id: string, at: number) {
    this.actions.push('schedule:' + id);
    if (this.fail === 'schedule') throw new Error('OS schedule failure');
    this.queue.set(id, at);
  }
  async cancel(id: string) {
    this.actions.push('cancel:' + id);
    if (this.failCancelId === id) throw new Error('OS cancellation failure');
    this.queue.delete(id);
  }
}
const firstAlarm = clock.now() + 60_000;
const secondAlarm = clock.now() + 120_000;

test('M3 A10 SQLite + Android-style cached queue: repair a future alarm once after process restart and never re-arm elapsed alerts', async (t) => {
  const scheduler = new TestScheduler();
  scheduler.renewOnLaunch = true;
  const session = fileDatabase(t, scheduler);
  let repo = session.open();
  await repo.dispatch({ type: 'reconcile' });
  const [task] = (
    await repo.dispatch({ type: 'add', task: { title: '定时复习', remindAt: firstAlarm } })
  ).tasks;
  const id = task.id;
  repo = session.reopen();
  await repo.dispatch({ type: 'reconcile' });
  await repo.dispatch({ type: 'reconcile' });
  assert.deepEqual(scheduler.actions, ['schedule:' + id, 'cancel:' + id, 'schedule:' + id]);
  assert.deepEqual(scheduler.queue, new Map([[id, firstAlarm]]));
  const later = planRepository(sqliteStore(port(session.db)), { now: () => secondAlarm }, scheduler);
  await later.dispatch({ type: 'reconcile' });
  assert.equal(later.read().tasks[0].reminderStatus, 'elapsed');
  assert.equal(scheduler.actions.length, 3);
  await later.dispatch({ type: 'delete', id });
  assert.equal(scheduler.queue.size, 0);
});

test('M3 A10 SQLite + simulated OS: denied, granted in settings, reschedule, complete, undo, delete and restart', async (t) => {
  const scheduler = new TestScheduler();
  const session = fileDatabase(t, scheduler);
  let repo = session.open();
  const request = { ...actions[0], remindAt: firstAlarm };
  await repo.dispatch({ type: 'reconcile' });
  assert.deepEqual(scheduler.prompts, []);
  scheduler.access = 'denied';
  const [saved] = (await repo.dispatch({ type: 'add', task: request })).tasks;
  const id = saved.id;
  assert.equal(saved.reminderStatus, 'denied');
  assert.equal(saved.remindAt, firstAlarm);
  assert.equal(scheduler.queue.size, 0);
  await repo.dispatch({ type: 'add', task: request });
  assert.deepEqual(scheduler.prompts, [true]);
  repo = session.reopen();
  assert.deepEqual(repo.read().tasks, [saved]);
  scheduler.access = 'granted';
  for (let i = 0; i < 2; i++) await repo.dispatch({ type: 'reconcile' });
  assert.equal(repo.read().tasks[0].reminderStatus, 'scheduled');
  assert.deepEqual(scheduler.prompts, [true, false, false]);
  assert.deepEqual(scheduler.actions, ['schedule:' + id]);
  assert.deepEqual(scheduler.queue, new Map([[id, firstAlarm]]));
  await repo.dispatch({
    type: 'edit',
    id,
    title: '调整个人安排',
    date: '2026-12-30',
    remindAt: secondAlarm,
  });
  assert.deepEqual(scheduler.actions, ['schedule:' + id, 'cancel:' + id, 'schedule:' + id]);
  assert.deepEqual(scheduler.queue, new Map([[id, secondAlarm]]));
  await repo.dispatch({ type: 'edit', id, title: '仅改标题', date: '2026-12-30' });
  assert.equal(scheduler.actions.length, 3);
  await Promise.all([true, true].map((done) => repo.dispatch({ type: 'done', id, done })));
  assert.equal(scheduler.queue.size, 0);
  assert.equal(scheduler.actions.length, 4);
  assert.equal(repo.read().tasks[0].remindAt, secondAlarm);
  assert.equal(repo.read().tasks[0].reminderStatus, 'none');
  repo = session.reopen();
  await Promise.all([false, false].map((done) => repo.dispatch({ type: 'done', id, done })));
  assert.deepEqual(scheduler.queue, new Map([[id, secondAlarm]]));
  assert.equal(scheduler.actions.length, 5);
  assert.equal(scheduler.prompts.at(-1), false);
  await repo.dispatch({ type: 'delete', id });
  assert.equal(scheduler.queue.size, 0);
  assert.equal(scheduler.actions.at(-1), 'cancel:' + id);
  assert.deepEqual(session.reopen().read().tasks, []);
});

test('M3 A12 SQLite: v1 migration failure rolls back both columns and version; v3 keeps every original row and rejects future versions', async (t) => {
  const session = fileDatabase(t);
  const db = session.db;
  db.exec(schemaV1);
  db.exec(`
    INSERT INTO preferences VALUES (1,1,'panjin','future-ai',2024,'dark');
    INSERT INTO favorites VALUES ('course:linear');
    INSERT INTO recent VALUES ('source:mcm27');
    INSERT INTO steps VALUES ('start-1');
    INSERT INTO cursors VALUES ('start','start-1');
    INSERT INTO files VALUES ('linear');
    INSERT INTO tasks VALUES ('mcm-action','美赛报名','2026-12-30',0,NULL,'none','mcm27','mcm27-register',
      '2027 年美赛大工报名通知','2026-12-31','source:mcm27');
    INSERT INTO tasks VALUES ('manual','登记复习进度',NULL,1,NULL,'none',NULL,NULL,NULL,NULL,NULL);
  `);
  const broken = port(db);
  const run = broken.execSync;
  broken.execSync = (sql) => {
    run(sql);
    throw new Error('interrupted');
  };
  assert.throws(() => sqliteStore(broken), /interrupted/);
  assert.equal(db.prepare('PRAGMA user_version').get()?.user_version, 1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM tasks').get()?.n, 2);
  assert.ok(
    !db
      .prepare('PRAGMA table_info(tasks)')
      .all()
      .some((row) => row.name === 'originalTitle'),
  );
  const migrated = session.reopen().read();
  assert.equal(session.db.prepare('PRAGMA user_version').get()?.user_version, 3);
  assert.deepEqual(migrated.profile, { campus: 'panjin', faculty: 'future-ai', cohort: 2024 });
  assert.equal(migrated.theme, 'dark');
  assert.deepEqual(migrated.favorites, ['course:linear']);
  assert.deepEqual(migrated.recent, ['source:mcm27']);
  assert.deepEqual(migrated.steps, ['start-1']);
  assert.deepEqual(migrated.cursors, { start: 'start-1' });
  assert.deepEqual(migrated.files, ['linear']);
  assert.equal(migrated.tasks.length, 2);
  const [manual, action] = migrated.tasks;
  assert.equal(manual.done, true);
  assert.equal(manual.originalTitle, null);
  assert.equal(action.originalTitle, '美赛报名');
  assert.equal(action.date, '2026-12-30');
  assert.equal(action.originalSourceDate, '2026-12-31');
  assert.deepEqual(session.reopen().read(), migrated);
  session.db.exec('PRAGMA user_version = 99');
  assert.throws(() => session.open(), /更新版本/);
  assert.equal(session.db.prepare('PRAGMA user_version').get()?.user_version, 99);
  assert.equal(session.db.prepare('SELECT count(*) AS n FROM tasks').get()?.n, 2);
});

test('M3 A14 SQLite: granular reset keeps unrelated records; whole reset leaves no personal rows, cursors or queued alarms', async (t) => {
  const scheduler = new TestScheduler();
  const session = fileDatabase(t, scheduler);
  let repo = session.open();
  async function seedPersonal() {
    await repo.dispatch({
      type: 'profile',
      profile: { campus: 'kaifaqu', faculty: 'future-ai', cohort: 2024 },
    });
    await repo.dispatch({ type: 'theme', theme: 'dark' });
    await repo.dispatch({ type: 'favorite', key: 'course:linear', value: true });
    await repo.dispatch({ type: 'visit', key: 'course:linear' });
    await repo.dispatch({ type: 'step', guideId: 'papers', stepId: 'papers-1', done: true });
    await repo.dispatch({ type: 'file', courseId: 'linear', saved: true });
    await repo.dispatch({ type: 'add', task: { ...actions[0], remindAt: firstAlarm } });
  }
  await seedPersonal();
  for (const section of ['favorites', 'recent', 'steps', 'profile', 'files', 'tasks'] as const) {
    const prior = repo.read();
    const expected =
      section === 'profile'
        ? { ...prior, profile: initialSnapshot().profile, theme: 'system', onboarded: false }
        : section === 'steps'
          ? { ...prior, steps: [], cursors: {} }
          : { ...prior, [section]: [] };
    await repo.dispatch({ type: 'clear', section });
    repo = session.reopen();
    assert.deepEqual(repo.read(), expected);
    assert.equal(scheduler.queue.size, section === 'tasks' ? 0 : 1);
  }
  assert.deepEqual(repo.read(), initialSnapshot());
  await seedPersonal();
  scheduler.queue.set('orphan-notification', secondAlarm);
  await repo.dispatch({ type: 'clear', section: 'all' });
  assert.equal(scheduler.queue.size, 0);
  assert.deepEqual(session.reopen().read(), initialSnapshot());
  for (const table of [
    'preferences',
    'favorites',
    'recent',
    'steps',
    'cursors',
    'tasks',
    'files',
    'contest_preferences',
  ]) {
    assert.equal(session.db.prepare('SELECT COUNT(*) AS n FROM ' + table).get()?.n, 0, table);
  }
});

test('M3 Web fallback: upgrade v1 in place, preserve the chosen alarm time and explicitly show unsupported notifications', async () => {
  let data = JSON.stringify({
    version: 1,
    state: {
      ...initialSnapshot(),
      tasks: [{ ...actions[0], id: 'existing', done: false, remindAt: null, reminderStatus: 'none' }],
    },
  });
  const repo = planRepository(
    browserStore({
      getItem: () => data,
      setItem: (_, value) => {
        data = value;
      },
    }),
    clock,
  );
  assert.equal(repo.read().tasks[0].originalSourceDate, actions[0].sourceDate);
  await repo.dispatch({
    type: 'edit',
    id: 'existing',
    title: '我自己的计划',
    date: null,
    remindAt: firstAlarm,
  });
  assert.equal(JSON.parse(data).version, 3);
  const [task] = repo.read().tasks;
  assert.equal(task.remindAt, firstAlarm);
  assert.equal(task.reminderStatus, 'unavailable');
  assert.equal(task.originalTitle, actions[0].title);
  await repo.dispatch({ type: 'clear', section: 'all' });
  assert.deepEqual(repo.read(), initialSnapshot());
});

test('M3 A10/A12 SQLite: personal date changes and explicit adoption cancel old alarms but preserve initial snapshots', async (t) => {
  const scheduler = new TestScheduler();
  const session = fileDatabase(t, scheduler);
  const repo = session.open();
  const task = { ...actions[0], remindAt: firstAlarm };
  const [old] = (await repo.dispatch({ type: 'add', task })).tasks;
  const id = old.id;
  // A changed source arriving during an offline content update must not overwrite personal edits.
  await repo.dispatch({
    type: 'edit',
    id,
    title: '自定标题',
    date: '2026-12-30',
    remindAt: firstAlarm,
  });
  assert.equal(repo.read().tasks[0].remindAt, null);
  assert.equal(scheduler.queue.size, 0);
  const changed = { ...task, date: '2027-01-03', sourceDate: '2027-01-03', title: '新版标题' };
  await repo.dispatch({ type: 'add', task: changed });
  const [pending] = repo.read().tasks;
  assert.equal(pending.sourceDate, old.sourceDate);
  assert.equal(pending.date, '2026-12-30');
  assert.equal(pending.title, '自定标题');
  await repo.dispatch({
    type: 'edit',
    id,
    title: pending.title,
    date: pending.date,
    remindAt: secondAlarm,
  });
  assert.equal(scheduler.queue.size, 1);
  await repo.dispatch({ type: 'acceptDate', id, date: changed.sourceDate });
  const [accepted] = session.reopen().read().tasks;
  assert.equal(scheduler.queue.size, 0);
  assert.equal(accepted.date, changed.sourceDate);
  assert.equal(accepted.sourceDate, changed.sourceDate);
  assert.equal(accepted.originalSourceDate, old.sourceDate);
  assert.equal(accepted.originalTitle, old.title);
  assert.equal(accepted.title, '自定标题');
  assert.equal(accepted.sourceTitle, old.sourceTitle);
  assert.equal(accepted.remindAt, null);
  assert.equal(accepted.reminderStatus, 'none');
});

test('M3 A10 SQLite: denied or unavailable service, scheduling failure, permission revoked, queue recovery and elapsed reminders', async (t) => {
  const scheduler = new TestScheduler();
  const session = fileDatabase(t, scheduler);
  const repo = session.open();
  scheduler.fail = 'schedule';
  const [first] = (
    await repo.dispatch({ type: 'add', task: { title: '检查引用格式', remindAt: firstAlarm } })
  ).tasks;
  assert.equal(first.reminderStatus, 'failed');
  assert.equal(first.date, null);
  const id = first.id;
  scheduler.fail = null;
  scheduler.queue.set('orphan', firstAlarm);
  await repo.dispatch({ type: 'reconcile' });
  assert.deepEqual(scheduler.queue, new Map([[id, firstAlarm]]));
  scheduler.queue.set(id, secondAlarm);
  await repo.dispatch({ type: 'reconcile' });
  assert.deepEqual(scheduler.queue, new Map([[id, firstAlarm]]));
  for (const failure of ['pending', 'permission'] as const) {
    scheduler.fail = failure;
    await repo.dispatch({ type: 'reconcile' });
    assert.equal(repo.read().tasks[0].reminderStatus, 'failed');
    assert.deepEqual(scheduler.queue, new Map([[id, firstAlarm]]));
  }
  scheduler.fail = null;
  scheduler.access = 'denied';
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(scheduler.queue.size, 0);
  assert.equal(repo.read().tasks[0].reminderStatus, 'denied');
  scheduler.access = 'unavailable';
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(repo.read().tasks[0].reminderStatus, 'unavailable');
  scheduler.access = 'granted';
  await repo.dispatch({ type: 'reconcile' });
  assert.equal(scheduler.queue.get(id), firstAlarm);
  scheduler.queue.clear(); // one-off alarm already fired
  const later = planRepository(sqliteStore(port(session.db)), { now: () => secondAlarm }, scheduler);
  await later.dispatch({ type: 'reconcile' });
  assert.equal(later.read().tasks[0].reminderStatus, 'elapsed');
  await later.dispatch({ type: 'done', id, done: true });
  await later.dispatch({ type: 'done', id, done: false });
  assert.equal(scheduler.queue.size, 0);
  assert.equal(later.read().tasks[0].reminderStatus, 'elapsed');
  await assert.rejects(
    later.dispatch({ type: 'add', task: { title: '日期无效', remindAt: Number.NaN } }),
  );
  assert.equal(later.read().tasks.length, 1);
});

test('M3 A10/A14 SQLite: restore schedules after failed database write or partial cancellation; no false success', async (t) => {
  const scheduler = new TestScheduler();
  const session = fileDatabase(t, scheduler);
  const repo = session.open();
  await repo.dispatch({ type: 'add', task: { title: '任务一', remindAt: firstAlarm } });
  await repo.dispatch({ type: 'add', task: { title: '任务二', remindAt: secondAlarm } });
  const saved = repo.read();
  const scheduled = new Map(scheduler.queue);
  const id = saved.tasks[0].id;
  scheduler.failCancelId = saved.tasks[1].id;
  await assert.rejects(repo.dispatch({ type: 'clear', section: 'all' }), ReminderCancellationError);
  assert.deepEqual(repo.read(), saved);
  assert.deepEqual(scheduler.queue, scheduled);
  scheduler.failCancelId = '';
  session.db.exec(
    "CREATE TRIGGER block_update BEFORE UPDATE ON tasks BEGIN SELECT RAISE(ABORT, 'simulated failure'); END;",
  );
  await assert.rejects(
    repo.dispatch({ type: 'edit', id, date: null, title: '修改', remindAt: secondAlarm + 6543 }),
    /simulated failure/,
  );
  assert.deepEqual(scheduler.queue, scheduled);
  assert.deepEqual(repo.read(), saved);
  session.db.exec('DROP TRIGGER block_update');
  await repo.dispatch({ type: 'clear', section: 'tasks' });
  assert.equal(scheduler.queue.size, 0);
  assert.deepEqual(session.reopen().read().tasks, []);
});

test('contest data: v2 → v3 preserves private plans, then persists, deduplicates and removes local catalogues independently', async (t) => {
  const session = fileDatabase(t);
  const first = session.open();
  await first.dispatch({ type: 'add', task: actions[0] });
  session.db.exec('DROP TABLE contest_preferences; PRAGMA user_version=2');
  const repo = session.reopen();
  assert.equal(repo.read().tasks.length, 1);
  assert.equal(session.db.prepare('PRAGMA user_version').get()?.user_version, 3);
  const list = readPolicy([{ page: 1, text: '推免竞赛目录\n1. 华为 ICT 大赛', scan: false }]);
  const value = {
    ...defaults(),
    lists: [list],
    active: list.id,
    certificate: '2025-10-26',
    interests: 'CAD、医学',
  };
  await repo.dispatch({ type: 'competitions', value });
  const row = findContest('tianchi-532538')!;
  const task = contestTask(row, '2026-12-28')!;
  await Promise.all([repo.dispatch({ type: 'add', task }), repo.dispatch({ type: 'add', task })]);
  await repo.dispatch({ type: 'favorite', key: task.origin, value: true });
  const reloaded = session.reopen();
  assert.deepEqual(reloaded.read().competitions, value);
  assert.equal(reloaded.read().tasks.length, 2);
  assert.equal(reloaded.read().tasks[0].originalSourceDate, row.deadline);
  await assert.rejects(
    reloaded.dispatch({ type: 'competitions', value: { ...value, active: 'missing' } }),
  );
  assert.deepEqual(reloaded.read().competitions, value);
  const erased = await reloaded.dispatch({ type: 'clear', section: 'competitions' });
  assert.deepEqual(erased.competitions, defaults());
  assert.equal(erased.tasks.length, 2);
  assert.deepEqual(erased.favorites, [task.origin]);
  assert.equal(session.db.prepare('SELECT count(*) n FROM contest_preferences').get()!.n, 0);
  await reloaded.dispatch({ type: 'competitions', value });
  await reloaded.dispatch({ type: 'clear', section: 'all' });
  assert.deepEqual(session.reopen().read(), initialSnapshot());
});
test('contest data: browser upgrades v2 and retains unrelated records on preference removal', async () => {
  let raw = JSON.stringify({
    version: 2,
    state: {
      ...initialSnapshot(),
      competitions: undefined,
      onboarded: true,
      favorites: ['source:mcm27'],
    },
  });
  const storage = {
    getItem: () => raw,
    setItem: (_: string, s: string) => {
      raw = s;
    },
  };
  const app = webRepository(storage);
  assert.equal(app.read().competitions.lists.length, 0);
  const list = readPolicy([{ page: 1, text: '竞赛目录\n1. 自主创新大赛', scan: false }]);
  await app.dispatch({
    type: 'competitions',
    value: { ...defaults(), lists: [list], active: list.id },
  });
  assert.equal(JSON.parse(raw).version, 3);
  const upgraded = webRepository(storage);
  assert.equal(upgraded.read().competitions.lists[0].rows[0].title, '自主创新大赛');
  await upgraded.dispatch({ type: 'clear', section: 'competitions' });
  assert.deepEqual(upgraded.read().favorites, ['source:mcm27']);
  assert(!raw.includes('自主创新大赛'));
});
