import type { Cents } from '../money';
import { matchRecurring } from '../matching';
import type { ExpenseCategory, RecurringExpense, Transaction } from '../types';
import type { IncomeCandidate } from './income';
import { isPersonRow, reversedHashes, rowToTransaction, sameName, type BankRow } from './sparkasse';

/** Dökümün uygulamaya nasıl gireceği: hangi satır harcama, hangisi sayılmaz. Ekran yalnız bunu gösterir. */
export interface ImportPlan {
  transactions: Transaction[];
  /** Harcama sayılmayan satırlar; eskiden alınmışsa silinir. */
  drop: string[];
  ownOutCents: Cents;
  ownInCents: Cents;
  peopleInCents: Cents;
  reversedCents: Cents;
  klarnaCents: Cents;
  byCategory: { category: ExpenseCategory; cents: Cents }[];
}

/** Sabit gider bu satırın ayında geçerli mi? Değilse satır harcama olarak kalır (geçmiş kaybolmasın). */
const covers = (e: RecurringExpense, date: string) =>
  e.startDate.slice(0, 7) <= date.slice(0, 7) && (!e.endDate || date.slice(0, 7) <= e.endDate.slice(0, 7));

export function planImport(rows: BankRow[], o: {
  holder?: string;
  incomes: IncomeCandidate[];
  /** Kayıtlı + bu aktarımda eklenecek sabit giderler. */
  recurring: RecurringExpense[];
  /** Satır hash → sabit gider id (algılamadan). */
  links: Map<string, string>;
}): ImportPlan {
  const reversed = reversedHashes(rows);
  const byId = new Map(o.recurring.map((e) => [e.id, e]));
  const isIncome = new Set(o.incomes.map((c) => c.label));
  const p: ImportPlan = { transactions: [], drop: [], ownOutCents: 0, ownInCents: 0, peopleInCents: 0, reversedCents: 0, klarnaCents: 0, byCategory: [] };
  const cat = new Map<ExpenseCategory, Cents>();
  for (const r of rows) {
    const out = r.amountCents < 0;
    if (reversed.has(r.hash)) { p.drop.push(r.hash); if (out) p.reversedCents -= r.amountCents; continue; }
    if (o.holder && sameName(r.counterparty, o.holder)) {
      p.drop.push(r.hash);
      if (out) p.ownOutCents -= r.amountCents; else p.ownInCents += r.amountCents;
      continue;
    }
    if (!out) {
      if (/lohn|gehalt/i.test(r.bookingText) || isIncome.has(r.counterparty) || /baf(?:oe|ö)g|wohngeld|stipendi|elterngeld|arbeitslosengeld/i.test(r.purpose)) continue;
      if (isPersonRow(r)) { p.peopleInCents += r.amountCents; continue; }
    }
    // Firmadan gelen iade/bonus eksi harcama olarak girer.
    const tx = rowToTransaction(r);
    if (out) {
      const link = o.links.get(r.hash);
      const rec = link ? byId.get(link) : undefined;
      if (link && (!rec || covers(rec, r.date))) tx.matchedRecurringId = link;
      else tx.matchedRecurringId = matchRecurring(tx, o.recurring.filter((e) => covers(e, r.date)));
    }
    p.transactions.push(tx);
    if (tx.isKlarnaSettlement) p.klarnaCents += tx.amountCents;
    else if (!tx.matchedRecurringId) cat.set(tx.category, (cat.get(tx.category) ?? 0) + tx.amountCents);
  }
  p.byCategory = [...cat].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents);
  return p;
}
