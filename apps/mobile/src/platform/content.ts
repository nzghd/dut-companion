import { openDatabaseSync } from 'expo-sqlite';
import { repository } from './versions';

export function contentRepository() {
  // The optional content cache must never block startup with a valid bundled release.
  let db: ReturnType<typeof openDatabaseSync> | undefined;
  function cache() {
    if (db) return db;
    const handle = openDatabaseSync('dut-content.db');
    try {
      handle.execSync('CREATE TABLE IF NOT EXISTS cache (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
      db = handle;
      return handle;
    } catch (error) {
      handle.closeSync();
      throw error;
    }
  }
  return repository({
    read: () =>
      cache().getFirstSync<{ body: string }>('SELECT body FROM cache WHERE id=1')?.body ?? null,
    write: (body) => {
      cache().runSync('INSERT OR REPLACE INTO cache (id,body) VALUES (1,?)', body);
    },
  });
}
