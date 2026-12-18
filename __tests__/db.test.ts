import { memoryDb } from './helpers/memoryDb';
import { createRepos } from '../src/db/repos';
import { migrate } from '../src/db/schema';
import type { Profile, Transaction } from '../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: true, kind: 'erststudium' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};
const tx = (id: string, date: string, hash?: string): Transaction => ({
  id, date, amountCents: 500, label: id, category: 'other', source: 'manual', assignment: 'private',
  businessSharePct: 0, isKlarnaSettlement: false, importHash: hash,
});

test('migrasyon user_version ayarlar ve tekrar çalışınca bozulmaz', () => {
  const db = memoryDb();
  migrate(db);
  expect(db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version).toBe(3);
});

test('ayarlar kaydet/oku; hesap değiştirince dosyadakiler gelir', () => {
  const r = createRepos(memoryDb());
  expect(r.getPrefs()).toEqual({});
  const p = { theme: 'dark' as const, hideAmounts: true, showTaxOnHome: false, showTips: true, savingsGoalCents: 50000 };
  r.savePrefs(p);
  expect(r.getPrefs()).toEqual(p);
  r.replaceAll({ profile, incomes: [], recurring: [], transactions: [], actuals: [], scenario: [] });
  expect(r.getPrefs()).toEqual({});
  r.replaceAll({ profile, incomes: [], recurring: [], transactions: [], actuals: [], scenario: [], prefs: p });
  expect(r.getPrefs()!.savingsGoalCents).toBe(50000);
});

test('profil kaydet/oku', () => {
  const r = createRepos(memoryDb());
  expect(r.getProfile()).toBeNull();
  r.saveProfile(profile); r.saveProfile({ ...profile, state: 'BY' });
  expect(r.getProfile()!.state).toBe('BY');
});

test('gelir ve sabit gider upsert/sil', () => {
  const db = memoryDb(); const r = createRepos(db);
  r.upsertIncome({ id: 'a', kind: 'employment', label: 'x', grossMonthlyCents: 100 });
  r.upsertIncome({ id: 'a', kind: 'employment', label: 'y', grossMonthlyCents: 200 });
  expect(r.listIncomes()).toHaveLength(1);
  expect(r.listIncomes()[0].label).toBe('y');
  r.deleteIncome('a');
  expect(r.listIncomes()).toHaveLength(0);
});

test('işlemler: yıl/ay filtresi, tekrar içe aktarma atlanır', () => {
  const db = memoryDb(); const r = createRepos(db);
  expect(r.insertTransactions([tx('1', '2026-05-01', 'h1'), tx('2', '2026-06-01', 'h2'), tx('3', '2025-12-31')]))
    .toEqual({ inserted: 3, skipped: 0 });
  expect(r.insertTransactions([tx('x', '2026-05-01', 'h1'), tx('4', '2026-05-02')]))
    .toEqual({ inserted: 1, skipped: 1 });
  expect(r.listTransactions(2026)).toHaveLength(3);
  expect(r.listTransactions(2026, 5)).toHaveLength(2);
  r.updateTransaction({ ...tx('4', '2026-05-02'), label: 'yeni' });
  expect(r.listTransactions(2026, 5).find((t) => t.id === '4')!.label).toBe('yeni');
  r.deleteTransaction('4');
  expect(r.listTransactions(2026, 5)).toHaveLength(1);
});

test('deleteAll hepsini siler', () => {
  const db = memoryDb(); const r = createRepos(db);
  r.saveProfile(profile); r.insertTransactions([tx('1', '2026-05-01')]);
  r.deleteAll();
  expect(r.getProfile()).toBeNull();
  expect(r.listTransactions(2026)).toHaveLength(0);
});
