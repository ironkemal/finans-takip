import type { AccountData } from '../backup/backup';
import type { Db } from './schema';
import type { IncomeSource, MonthActual, Prefs, Profile, RecurringExpense, ScenarioItem, Transaction } from '../domain/types';

type Row = { json: string };

export function createRepos(db: Db) {
  const parse = <T>(rows: Row[]): T[] => rows.map((r) => JSON.parse(r.json) as T);
  const upsert = (table: string, id: string, value: unknown) =>
    db.runSync(`INSERT INTO ${table} (id, json) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json`,
      id, JSON.stringify(value));

  const TABLES = ['profile', 'income_source', 'recurring_expense', 'tx', 'month_actual', 'scenario_item', 'prefs'];

  return {
    getProfile(): Profile | null {
      const r = db.getFirstSync<Row>('SELECT json FROM profile WHERE id = 1');
      return r ? (JSON.parse(r.json) as Profile) : null;
    },
    saveProfile(p: Profile): void {
      db.runSync('INSERT INTO profile (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
        JSON.stringify(p));
    },

    getPrefs(): Partial<Prefs> {
      const r = db.getFirstSync<Row>('SELECT json FROM prefs WHERE id = 1');
      return r ? (JSON.parse(r.json) as Partial<Prefs>) : {};
    },
    savePrefs(p: Prefs): void {
      db.runSync('INSERT INTO prefs (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json', JSON.stringify(p));
    },

    listIncomes: (): IncomeSource[] => parse(db.getAllSync<Row>('SELECT json FROM income_source ORDER BY rowid')),
    upsertIncome: (i: IncomeSource): void => { upsert('income_source', i.id, i); },
    deleteIncome: (id: string): void => {
      db.runSync('DELETE FROM income_source WHERE id = ?', id);
      db.runSync('DELETE FROM month_actual WHERE key LIKE ?', `%:${id}`);
    },

    listRecurring: (): RecurringExpense[] => parse(db.getAllSync<Row>('SELECT json FROM recurring_expense ORDER BY rowid')),
    upsertRecurring: (e: RecurringExpense): void => { upsert('recurring_expense', e.id, e); },
    deleteRecurring: (id: string): void => { db.runSync('DELETE FROM recurring_expense WHERE id = ?', id); },

    /** month verilmezse tüm yıl. */
    listTransactions(year: number, month?: number): Transaction[] {
      const prefix = month ? `${year}-${String(month).padStart(2, '0')}-%` : `${year}-%`;
      return parse(db.getAllSync<Row>('SELECT json FROM tx WHERE date LIKE ? ORDER BY date DESC, rowid DESC', prefix));
    },
    insertTransactions(rows: Transaction[]): { inserted: number; skipped: number } {
      let inserted = 0;
      db.withTransactionSync(() => {
        for (const t of rows) {
          const r = db.runSync('INSERT OR IGNORE INTO tx (id, date, import_hash, json) VALUES (?, ?, ?, ?)',
            t.id, t.date, t.importHash ?? null, JSON.stringify(t));
          inserted += r.changes;
        }
      });
      return { inserted, skipped: rows.length - inserted };
    },
    /**
     * Döküm aktarımı: yeni satırları ekler; daha önce alınmış satırda eksik bağlantıyı/kategoriyi tamamlar
     * (elle düzeltilene dokunmaz). `drop`: artık harcama sayılmayan eski satırlar (kendi hesabına transfer, iade).
     */
    syncImported(rows: Transaction[], drop: string[]): { inserted: number; updated: number } {
      let inserted = 0, updated = 0;
      db.withTransactionSync(() => {
        const old = new Map(parse<Transaction>(db.getAllSync<Row>('SELECT json FROM tx WHERE import_hash IS NOT NULL'))
          .map((t) => [t.importHash as string, t]));
        for (const h of drop) {
          const o = old.get(h);
          if (o && !o.edited) updated += db.runSync('DELETE FROM tx WHERE id = ?', o.id).changes;
        }
        for (const t of rows) {
          const o = old.get(t.importHash ?? '');
          if (!o) {
            inserted += db.runSync('INSERT OR IGNORE INTO tx (id, date, import_hash, json) VALUES (?, ?, ?, ?)',
              t.id, t.date, t.importHash ?? null, JSON.stringify(t)).changes;
            continue;
          }
          const next: Transaction = { ...o, matchedRecurringId: o.matchedRecurringId ?? t.matchedRecurringId,
            ...(o.edited ? {} : { label: t.label, category: t.category, isKlarnaSettlement: t.isKlarnaSettlement }) };
          const json = JSON.stringify(next);
          if (json !== JSON.stringify({ ...o, matchedRecurringId: o.matchedRecurringId })) {
            updated += db.runSync('UPDATE tx SET json = ? WHERE id = ?', json, o.id).changes;
          }
        }
      });
      return { inserted, updated };
    },
    updateTransaction(t: Transaction): void {
      db.runSync('UPDATE tx SET date = ?, import_hash = ?, json = ? WHERE id = ?',
        t.date, t.importHash ?? null, JSON.stringify(t), t.id);
    },
    deleteTransaction: (id: string): void => { db.runSync('DELETE FROM tx WHERE id = ?', id); },
    listAllTransactions: (): Transaction[] => parse(db.getAllSync<Row>('SELECT json FROM tx ORDER BY date DESC, rowid DESC')),

    listActuals: (): MonthActual[] => parse(db.getAllSync<Row>('SELECT json FROM month_actual')),
    setActual(a: MonthActual): void {
      db.runSync('INSERT INTO month_actual (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json',
        `${a.month}:${a.incomeId}`, JSON.stringify(a));
    },
    clearActual: (incomeId: string, month: string): void => { db.runSync('DELETE FROM month_actual WHERE key = ?', `${month}:${incomeId}`); },

    listScenario: (): ScenarioItem[] => parse(db.getAllSync<Row>('SELECT json FROM scenario_item ORDER BY rowid')),
    upsertScenario: (s: ScenarioItem): void => { upsert('scenario_item', s.id, s); },
    deleteScenario: (id: string): void => { db.runSync('DELETE FROM scenario_item WHERE id = ?', id); },

    /** Tek işlemde: hata olursa eski veriler olduğu gibi kalır. */
    replaceAll(d: AccountData): void {
      db.withTransactionSync(() => {
        for (const t of TABLES) db.runSync(`DELETE FROM ${t}`);
        db.runSync('INSERT INTO profile (id, json) VALUES (1, ?)', JSON.stringify(d.profile));
        if (d.prefs) db.runSync('INSERT INTO prefs (id, json) VALUES (1, ?)', JSON.stringify(d.prefs));
        for (const i of d.incomes) upsert('income_source', i.id, i);
        for (const e of d.recurring) upsert('recurring_expense', e.id, e);
        for (const s of d.scenario) upsert('scenario_item', s.id, s);
        for (const a of d.actuals) db.runSync('INSERT INTO month_actual (key, json) VALUES (?, ?)', `${a.month}:${a.incomeId}`, JSON.stringify(a));
        // Liste en yeni önce gelir; aynı günün sırası korunsun diye tersten yazılır.
        for (const t of [...d.transactions].reverse()) {
          db.runSync('INSERT INTO tx (id, date, import_hash, json) VALUES (?, ?, ?, ?)', t.id, t.date, t.importHash ?? null, JSON.stringify(t));
        }
      });
    },
    deleteAll(): void {
      db.withTransactionSync(() => {
        for (const t of TABLES) db.runSync(`DELETE FROM ${t}`);
      });
    },
  };
}
export type Repos = ReturnType<typeof createRepos>;
