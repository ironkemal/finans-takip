import { openDatabaseSync } from 'expo-sqlite';
import { createRepos, type Repos } from './repos';
import { migrate, type Db } from './schema';

let cached: Repos | null = null;

/** Uygulamanın tek veritabanı; ilk çağrıda açılır ve migrasyonlar çalışır. */
export function getRepos(): Repos {
  if (!cached) {
    const db = openDatabaseSync('finans.db') as unknown as Db;
    migrate(db);
    cached = createRepos(db);
  }
  return cached;
}
