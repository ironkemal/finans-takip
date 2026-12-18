/** expo-sqlite SQLiteDatabase'in kullandığımız alt kümesi (testte better-sqlite3 adaptörü verilir). */
export interface Db {
  execSync(sql: string): void;
  runSync(sql: string, ...params: (string | number | null)[]): { changes: number };
  getAllSync<T>(sql: string, ...params: (string | number | null)[]): T[];
  getFirstSync<T>(sql: string, ...params: (string | number | null)[]): T | null;
  withTransactionSync(task: () => void): void;
}

const MIGRATIONS: string[] = [
  // v1
  `CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL);
   CREATE TABLE income_source (id TEXT PRIMARY KEY, json TEXT NOT NULL);
   CREATE TABLE recurring_expense (id TEXT PRIMARY KEY, json TEXT NOT NULL);
   CREATE TABLE tx (id TEXT PRIMARY KEY, date TEXT NOT NULL, import_hash TEXT UNIQUE, json TEXT NOT NULL);
   CREATE INDEX tx_date ON tx(date);`,
  // v2: aylık gerçek gelir (maaş saatle değişince) ve Was-wäre-wenn senaryo kalemleri
  `CREATE TABLE month_actual (key TEXT PRIMARY KEY, json TEXT NOT NULL);
   CREATE TABLE scenario_item (id TEXT PRIMARY KEY, json TEXT NOT NULL);`,
  // v3: uygulama ayarları (tema, tutar gizleme, hedefler)
  `CREATE TABLE prefs (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL);`,
];

export function migrate(db: Db): void {
  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[v]);
      db.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
