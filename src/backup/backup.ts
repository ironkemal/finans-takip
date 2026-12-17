import type { IncomeSource, MonthActual, Profile, RecurringExpense, ScenarioItem, Transaction } from '../domain/types';

/** Uygulamadaki her şey: hesabı başka telefona taşımak ya da yeniden kurulumda geri yüklemek için. */
export interface AccountData {
  profile: Profile;
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  transactions: Transaction[];
  actuals: MonthActual[];
  scenario: ScenarioItem[];
}

interface Envelope { app: 'finans-takip'; v: 2; account: AccountData }

export class BackupError extends Error {}

/** Hesap dosyası: şifresiz JSON (kullanıcı kararı). Kişisel veri içerir; depoya ya da APK'ya konmaz. */
export function packAccount(account: AccountData): string {
  const e: Envelope = { app: 'finans-takip', v: 2, account };
  return JSON.stringify(e);
}

export function unpackAccount(text: string): AccountData {
  let e: Envelope;
  try { e = JSON.parse(text) as Envelope; } catch { throw new BackupError('format'); }
  const d = e?.account;
  if (e?.app !== 'finans-takip' || e.v !== 2 || !d?.profile
    || ![d.incomes, d.recurring, d.transactions, d.actuals, d.scenario].every(Array.isArray)) throw new BackupError('format');
  return d;
}
