import { useMemo } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { getRepos } from '../db/client';
import type { Repos } from '../db/repos';
import { advise, type Advice } from '../domain/advice';
import { withResolved } from '../domain/netGross';
import { getParams } from '../domain/params';
import { computeTax, type TaxResult } from '../domain/taxEngine';
import type { IncomeSource, Profile, RecurringExpense, TaxInput, Transaction } from '../domain/types';

export interface TaxState {
  loaded: boolean;
  profile: Profile | null;
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  transactions: Transaction[]; // profil vergi yılına ait
  result: TaxResult | null;
  advice: Advice[];
  load(): void;
  saveProfile(p: Profile): void;
  upsertIncome(i: IncomeSource): void;
  deleteIncome(id: string): void;
  upsertRecurring(e: RecurringExpense): void;
  deleteRecurring(id: string): void;
  addTransactions(rows: Transaction[]): { inserted: number; skipped: number };
  updateTransaction(t: Transaction): void;
  deleteTransaction(id: string): void;
  resetAll(): void;
}

type Data = Pick<TaxState, 'profile' | 'incomes' | 'recurring' | 'transactions'>;

function derive(d: Data): Pick<TaxState, 'result' | 'advice'> {
  if (!d.profile) return { result: null, advice: [] };
  const input = { profile: d.profile, incomes: d.incomes, recurring: d.recurring, transactions: d.transactions };
  const result = computeTax(input);
  return { result, advice: advise(input, result) };
}

function readAll(r: Repos): Data {
  const profile = r.getProfile();
  return {
    profile,
    incomes: r.listIncomes(),
    recurring: r.listRecurring(),
    transactions: profile ? r.listTransactions(profile.taxYear) : [],
  };
}

export function createTaxStore(repos: () => Repos) {
  return createStore<TaxState>((set) => {
    const refresh = () => {
      const d = readAll(repos());
      set({ ...d, ...derive(d), loaded: true });
    };
    return {
      loaded: false, profile: null, incomes: [], recurring: [], transactions: [], result: null, advice: [],
      load: refresh,
      saveProfile: (p) => {
        const r = repos();
        r.saveProfile(p);
        // Eyalet/kilise/çocuk değişince net↔brüt çözümlerini tazele.
        const { params } = getParams(p.taxYear);
        for (const inc of r.listIncomes()) if (inc.entry) r.upsertIncome(withResolved(inc, p, params));
        refresh();
      },
      upsertIncome: (i) => { repos().upsertIncome(i); refresh(); },
      deleteIncome: (id) => { repos().deleteIncome(id); refresh(); },
      upsertRecurring: (e) => { repos().upsertRecurring(e); refresh(); },
      deleteRecurring: (id) => { repos().deleteRecurring(id); refresh(); },
      addTransactions: (rows) => { const r = repos().insertTransactions(rows); refresh(); return r; },
      updateTransaction: (t) => { repos().updateTransaction(t); refresh(); },
      deleteTransaction: (id) => { repos().deleteTransaction(id); refresh(); },
      resetAll: () => { repos().deleteAll(); refresh(); },
    };
  });
}

const store = createTaxStore(getRepos);
export const useTaxInput = <T,>(selector: (s: TaxState) => T): T => useStore(store, selector);
export const taxStore = store;

/** Ekranlar için: profil varsa birleşik vergi girdisi + sonuç + öneriler. */
export function useTaxData(): { input: TaxInput | null; result: TaxResult | null; advice: Advice[] } {
  const profile = useTaxInput((s) => s.profile);
  const incomes = useTaxInput((s) => s.incomes);
  const recurring = useTaxInput((s) => s.recurring);
  const transactions = useTaxInput((s) => s.transactions);
  const result = useTaxInput((s) => s.result);
  const advice = useTaxInput((s) => s.advice);
  const input = useMemo(
    () => (profile ? { profile, incomes, recurring, transactions } : null),
    [profile, incomes, recurring, transactions],
  );
  return { input, result, advice };
}
