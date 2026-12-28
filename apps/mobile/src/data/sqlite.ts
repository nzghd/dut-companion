import { defaults, validatePreferences } from '../competitions/model';
import { initialSnapshot, type SnapshotStore } from './repository';
import type { Snapshot, Task } from './types';

// The same SQL runs against Expo SQLite on phones and node:sqlite in the integration tests.
export interface Database {
  execSync(sql: string): void;
  runSync(sql: string, ...parameters: (number | string | null)[]): unknown;
  getAllSync<T>(sql: string): T[];
  withTransactionSync(work: () => void): void;
}

export const schemaV1 = `
  CREATE TABLE preferences (
    singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
    onboarded INTEGER NOT NULL,
    campus TEXT NOT NULL,
    faculty TEXT,
    cohort INTEGER,
    theme TEXT NOT NULL
  );
  CREATE TABLE favorites (id TEXT PRIMARY KEY NOT NULL);
  CREATE TABLE recent (id TEXT PRIMARY KEY NOT NULL);
  CREATE TABLE steps (id TEXT PRIMARY KEY NOT NULL);
  CREATE TABLE cursors (guideId TEXT PRIMARY KEY NOT NULL, stepId TEXT NOT NULL);
  CREATE TABLE files (id TEXT PRIMARY KEY NOT NULL);
  CREATE TABLE tasks (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    date TEXT,
    done INTEGER NOT NULL CHECK(done IN (0, 1)),
    remindAt INTEGER,
    reminderStatus TEXT NOT NULL,
    sourceId TEXT, actionId TEXT, sourceTitle TEXT, sourceDate TEXT, origin TEXT,
    CHECK ((sourceId IS NULL) = (actionId IS NULL)),
    UNIQUE (sourceId, actionId)
  );
  PRAGMA user_version = 1;
`;

const schemaV2 = `
  ALTER TABLE tasks ADD COLUMN originalTitle TEXT;
  ALTER TABLE tasks ADD COLUMN originalSourceDate TEXT;
  UPDATE tasks SET originalTitle = title, originalSourceDate = sourceDate
    WHERE sourceId IS NOT NULL OR origin IS NOT NULL;
  PRAGMA user_version = 2;
`;

function migrate(db: Database) {
  const version = db.getAllSync<{ user_version: number }>('PRAGMA user_version')[0].user_version;
  if (version === 3) return;
  if (![0, 1, 2].includes(version)) throw new Error('个人数据来自更新版本，请升级应用后再打开。');
  db.withTransactionSync(() => {
    if (version === 0) db.execSync(schemaV1);
    if (version < 2) db.execSync(schemaV2);
    db.execSync(
      'CREATE TABLE contest_preferences (singleton INTEGER PRIMARY KEY CHECK(singleton = 1), data TEXT NOT NULL); PRAGMA user_version = 3;',
    );
  });
}

type List = 'favorites' | 'recent' | 'steps' | 'files';
type Preferences = Snapshot['profile'] & { theme: Snapshot['theme']; onboarded: number };

function saveTasks(db: Database, previous: Task[], next: Task[]) {
  const remaining = new Set(next.map((t) => t.id));
  const existing = new Map(previous.map((t) => [t.id, t]));
  for (const task of previous) {
    if (!remaining.has(task.id)) db.runSync('DELETE FROM tasks WHERE id = ?', task.id);
  }
  for (const task of next) {
    if (existing.get(task.id) === task) continue;
    db.runSync(
      `INSERT INTO tasks (id, title, date, done, remindAt, reminderStatus,
                          sourceId, actionId, sourceTitle, sourceDate, origin, originalTitle, originalSourceDate)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, date = excluded.date,
         done = excluded.done, remindAt = excluded.remindAt, reminderStatus = excluded.reminderStatus,
         sourceDate = excluded.sourceDate`,
      task.id,
      task.title,
      task.date,
      Number(task.done),
      task.remindAt,
      task.reminderStatus,
      task.sourceId,
      task.actionId,
      task.sourceTitle,
      task.sourceDate,
      task.origin,
      task.originalTitle ?? null,
      task.originalSourceDate ?? null,
    );
  }
}

export function sqliteStore(db: Database): SnapshotStore {
  migrate(db);
  function ids(table: List) {
    return db
      .getAllSync<{ id: string }>(`SELECT id FROM ${table} ORDER BY rowid DESC`)
      .map((row) => row.id);
  }
  return {
    load() {
      const state = initialSnapshot();
      const contests = db.getAllSync<{ data: string }>('SELECT data FROM contest_preferences')[0];
      if (contests) state.competitions = validatePreferences(JSON.parse(contests.data));
      const prefs = db.getAllSync<Preferences>('SELECT * FROM preferences')[0];
      if (prefs) {
        state.profile = { campus: prefs.campus, faculty: prefs.faculty, cohort: prefs.cohort };
        state.theme = prefs.theme;
        state.onboarded = Boolean(prefs.onboarded);
      }
      state.favorites = ids('favorites');
      state.recent = ids('recent');
      state.steps = ids('steps');
      state.files = ids('files');
      const cursors = db.getAllSync<{ guideId: string; stepId: string }>('SELECT * FROM cursors');
      state.cursors = Object.fromEntries(cursors.map((row) => [row.guideId, row.stepId]));
      state.tasks = db
        .getAllSync<Omit<Task, 'done'> & { done: number }>('SELECT * FROM tasks ORDER BY rowid DESC')
        .map((row) => ({ ...row, done: Boolean(row.done) }));
      return state;
    },
    commit(previous, next) {
      db.withTransactionSync(() => {
        if (previous.competitions !== next.competitions) {
          const data = JSON.stringify(next.competitions);
          if (data === JSON.stringify(defaults())) db.runSync('DELETE FROM contest_preferences');
          else db.runSync('INSERT OR REPLACE INTO contest_preferences VALUES (1, ?)', data);
        }
        if (
          previous.profile !== next.profile ||
          previous.theme !== next.theme ||
          previous.onboarded !== next.onboarded
        ) {
          const { campus, faculty, cohort } = next.profile;
          if (!next.onboarded && next.theme === 'system') {
            db.execSync('DELETE FROM preferences');
          } else {
            db.runSync(
              'INSERT OR REPLACE INTO preferences VALUES (1, ?, ?, ?, ?, ?)',
              Number(next.onboarded),
              campus,
              faculty,
              cohort,
              next.theme,
            );
          }
        }
        for (const table of ['favorites', 'recent', 'steps', 'files'] as const) {
          if (previous[table] === next[table]) continue;
          // Keep list order, and avoid a separate bridge call for every previous visit.
          db.execSync(`DELETE FROM ${table}`);
          const values = [...next[table]].reverse();
          for (let start = 0; start < values.length; start += 500) {
            const batch = values.slice(start, start + 500);
            const placeholders = batch.map(() => '(?)').join(',');
            db.runSync(`INSERT INTO ${table} (id) VALUES ${placeholders}`, ...batch);
          }
        }
        if (previous.cursors !== next.cursors) {
          for (const guideId of Object.keys(previous.cursors)) {
            if (!Object.hasOwn(next.cursors, guideId))
              db.runSync('DELETE FROM cursors WHERE guideId = ?', guideId);
          }
          for (const [guideId, stepId] of Object.entries(next.cursors)) {
            if (previous.cursors[guideId] !== stepId) {
              db.runSync('INSERT OR REPLACE INTO cursors VALUES (?, ?)', guideId, stepId);
            }
          }
        }
        if (previous.tasks !== next.tasks) saveTasks(db, previous.tasks, next.tasks);
      });
    },
  };
}
