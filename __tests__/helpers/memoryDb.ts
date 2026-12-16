import Database from 'better-sqlite3';
import { migrate, type Db } from '../../src/db/schema';

/** better-sqlite3'ü expo-sqlite benzeri eşzamanlı arayüze uyarlar (yalnız testler için). */
export function memoryDb(): Db {
  const d = new Database(':memory:');
  const db: Db = {
    execSync: (sql) => { d.exec(sql); },
    runSync: (sql, ...p) => ({ changes: d.prepare(sql).run(...p).changes }),
    getAllSync: <T,>(sql: string, ...p: (string | number | null)[]) => d.prepare(sql).all(...p) as T[],
    getFirstSync: <T,>(sql: string, ...p: (string | number | null)[]) => (d.prepare(sql).get(...p) as T) ?? null,
    withTransactionSync: (task) => { d.transaction(task)(); },
  };
  migrate(db);
  return db;
}
