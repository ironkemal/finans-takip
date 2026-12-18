import { useMemo } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { AccountData } from '../backup/backup';
import { getRepos } from '../db/client';
import type { Repos } from '../db/repos';
import { advise, type Advice } from '../domain/advice';
import type { BudgetInput } from '../domain/budget';
import { migrateProfile } from '../domain/migrate';
import { resolveIncomeFull } from '../domain/changes';
import { getParams } from '../domain/params';
import { computeTax, type TaxResult } from '../domain/taxEngine';
import { DEFAULT_PREFS, type IncomeSource, type MonthActual, type Prefs, type Profile, type RecurringExpense, type ScenarioItem, type TaxInput, type Transaction } from '../domain/types';

export interface TaxState {
  loaded: boolean;
  profile: Profile | null;
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  /** Tüm harcamalar (bütçe tüm ayları gösterir; vergi kendi yılını süzer). */
  transactions: Transaction[];
  actuals: MonthActual[];
  scenario: ScenarioItem[];
  result: TaxResult | null;
  /** Partner ayrı beyan veriyorsa (o yıl evli değilse) partnerin kendi sonucu. */
  partnerResult: TaxResult | null;
  advice: Advice[];
  prefs: Prefs;
  setPrefs(p: Partial<Prefs>): void;
  load(): void;
  saveProfile(p: Profile): void;
  upsertIncome(i: IncomeSource): void;
  deleteIncome(id: string): void;
  upsertRecurring(e: RecurringExpense): void;
  deleteRecurring(id: string): void;
  addTransactions(rows: Transaction[]): { inserted: number; skipped: number };
  syncImported(rows: Transaction[], drop: string[]): { inserted: number; updated: number };
  updateTransaction(t: Transaction): void;
  deleteTransaction(id: string): void;
  setActual(a: MonthActual): void;
  setActuals(list: MonthActual[]): void;
  clearActual(incomeId: string, month: string): void;
  upsertScenario(s: ScenarioItem): void;
  deleteScenario(id: string): void;
  resetAll(): void;
  /** Tüm kayıtları hesap dosyasındakilerle değiştirir. */
  replaceAll(d: AccountData): void;
}

type Data = Pick<TaxState, 'profile' | 'incomes' | 'recurring' | 'transactions' | 'actuals' | 'scenario' | 'prefs'>;

const todayYm = () => new Date().toISOString().slice(0, 7);

function derive(d: Data): Pick<TaxState, 'result' | 'partnerResult' | 'advice'> {
  if (!d.profile) return { result: null, partnerResult: null, advice: [] };
  const input = { profile: d.profile, incomes: d.incomes, recurring: d.recurring, transactions: d.transactions };
  const result = computeTax(input, d.actuals);
  const partnerResult = d.profile.partner && result.scope === 'self' && d.incomes.some((i) => i.owner === 'partner')
    ? computeTax(input, d.actuals, 'partner') : null;
  return { result, partnerResult, advice: advise(input, result) };
}

function readAll(r: Repos): Data {
  let profile = r.getProfile();
  let incomes = r.listIncomes();
  if (profile) {
    const m = migrateProfile(profile, incomes);
    if (m.changed) {
      r.saveProfile(m.profile);
      for (const i of m.incomes) r.upsertIncome(i);
      profile = m.profile;
      incomes = m.incomes;
    }
  }
  return {
    profile, incomes,
    recurring: r.listRecurring(),
    transactions: r.listAllTransactions(),
    actuals: r.listActuals(),
    scenario: r.listScenario(),
    prefs: { ...DEFAULT_PREFS, ...r.getPrefs() },
  };
}

export function createTaxStore(repos: () => Repos) {
  return createStore<TaxState>((set, get) => {
    const refresh = () => {
      const d = readAll(repos());
      set({ ...d, ...derive(d), loaded: true });
    };
    return {
      loaded: false, profile: null, incomes: [], recurring: [], transactions: [], actuals: [], scenario: [],
      result: null, partnerResult: null, advice: [], prefs: DEFAULT_PREFS,
      load: refresh,
      setPrefs: (p) => { const next = { ...get().prefs, ...p }; repos().savePrefs(next); set({ prefs: next }); },
      saveProfile: (p) => {
        const r = repos();
        r.saveProfile(p);
        // Eyalet/kilise/çocuk/evlilik değişince net↔brüt çözümlerini tazele.
        const { params } = getParams(p.taxYear);
        for (const inc of r.listIncomes()) {
          if (inc.entry || inc.hourlyRateCents !== undefined || inc.changes?.length) r.upsertIncome(resolveIncomeFull(inc, p, params, todayYm()));
        }
        refresh();
      },
      upsertIncome: (i) => { repos().upsertIncome(i); refresh(); },
      deleteIncome: (id) => { repos().deleteIncome(id); refresh(); },
      upsertRecurring: (e) => { repos().upsertRecurring(e); refresh(); },
      deleteRecurring: (id) => { repos().deleteRecurring(id); refresh(); },
      addTransactions: (rows) => { const r = repos().insertTransactions(rows); refresh(); return r; },
      syncImported: (rows, drop) => { const r = repos().syncImported(rows, drop); refresh(); return r; },
      updateTransaction: (t) => { repos().updateTransaction(t); refresh(); },
      deleteTransaction: (id) => { repos().deleteTransaction(id); refresh(); },
      setActual: (a) => { repos().setActual(a); refresh(); },
      setActuals: (list) => { const r = repos(); for (const a of list) r.setActual(a); refresh(); },
      clearActual: (id, m) => { repos().clearActual(id, m); refresh(); },
      upsertScenario: (s) => { repos().upsertScenario(s); refresh(); },
      deleteScenario: (id) => { repos().deleteScenario(id); refresh(); },
      replaceAll: (d) => { repos().replaceAll(d); refresh(); },
      resetAll: () => { repos().deleteAll(); refresh(); },
    };
  });
}

const store = createTaxStore(getRepos);
export const useTaxInput = <T,>(selector: (s: TaxState) => T): T => useStore(store, selector);
export const taxStore = store;

/** Ekranlar için: profil varsa birleşik vergi girdisi + sonuç + öneriler. */
export function useTaxData(): { input: TaxInput | null; result: TaxResult | null; partnerResult: TaxResult | null; advice: Advice[] } {
  const profile = useTaxInput((s) => s.profile);
  const incomes = useTaxInput((s) => s.incomes);
  const recurring = useTaxInput((s) => s.recurring);
  const transactions = useTaxInput((s) => s.transactions);
  const result = useTaxInput((s) => s.result);
  const partnerResult = useTaxInput((s) => s.partnerResult);
  const advice = useTaxInput((s) => s.advice);
  const input = useMemo(
    () => (profile ? { profile, incomes, recurring, transactions } : null),
    [profile, incomes, recurring, transactions],
  );
  return { input, result, partnerResult, advice };
}

/** Bütçe ekranları için girdi (senaryo isteğe bağlı eklenir). */
export function useBudgetInput(withScenario = false): BudgetInput | null {
  const { input } = useTaxData();
  const actuals = useTaxInput((s) => s.actuals);
  const scenario = useTaxInput((s) => s.scenario);
  return useMemo(
    () => (input ? { ...input, actuals, scenario: withScenario ? scenario : undefined } : null),
    [input, actuals, scenario, withScenario],
  );
}
