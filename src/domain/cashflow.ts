import { activeMonths, incomeYearly } from './annualize';
import type { Cents } from './money';
import type { TaxResult } from './taxEngine';
import type { IncomeSource, RecurringExpense, TaxInput } from './types';

export interface MonthlyCashflow {
  netIncome: Cents;
  fixed: Cents;
  variable: Cents;
  klarna: { settlements: Cents; itemized: Cents; unexplained: Cents };
  remaining: Cents;
}

const ym = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

/** Kaynak/gider ayda aktif mi? (başlangıç/bitiş tarihleri ay hassasiyetinde) */
function activeInMonth(start: string | undefined, end: string | undefined, year: number, month: number): boolean {
  const key = ym(year, month);
  if (start && start.slice(0, 7) > key) return false;
  if (end && end.slice(0, 7) < key) return false;
  return true;
}

function monthlyEquivalent(e: RecurringExpense, year: number, month: number): Cents {
  if (!activeInMonth(e.startDate, e.endDate, year, month)) return 0;
  if (e.interval === 'monthly') return e.amountCents;
  if (e.interval === 'quarterly') return Math.round(e.amountCents / 3);
  return Math.round(e.amountCents / 12);
}

function monthlyGross(i: IncomeSource, year: number, month: number): Cents {
  if (!activeInMonth(i.startDate, i.endDate, year, month)) return 0;
  const n = activeMonths(i.startDate, i.endDate, year);
  return n === 0 ? 0 : Math.round(incomeYearly(i, year) / n);
}

export function monthlyCashflow(input: TaxInput, result: TaxResult, year: number, month: number): MonthlyCashflow {
  // Net'i kullanıcı girdiyse (veya bordrodan hesaplandıysa) aynen kullan; diğerleri için tahmini net oran.
  const known = input.incomes.filter((i) => i.netMonthlyCents !== undefined);
  const rest = input.incomes.filter((i) => i.netMonthlyCents === undefined);
  const knownNet = known.reduce((a, i) => a + (activeInMonth(i.startDate, i.endDate, year, month) ? (i.netMonthlyCents as number) : 0), 0);

  const grossRest = rest.reduce((a, i) => a + incomeYearly(i, year), 0) / 100;
  const socialRest = rest.reduce((a, i) => a + (result.social.bySource[i.id] ?? 0), 0);
  const withheldKnown = known.reduce((a, i) => a + (result.withheld.bySource[i.id] ?? 0), 0);
  const extraTax = Math.max(0, result.totalTax - withheldKnown - rest.reduce((a, i) => a + (result.withheld.bySource[i.id] ?? 0), 0)) +
    rest.reduce((a, i) => a + (result.withheld.bySource[i.id] ?? 0), 0) + result.gewerbe.gewSt;
  const netRest = grossRest - socialRest - extraTax;
  const ratio = grossRest > 0 ? Math.max(0, netRest / grossRest) : 0;
  const restNet = rest.reduce((a, i) => a + monthlyGross(i, year, month), 0) * ratio;
  const netIncome = Math.round(knownNet + restNet);

  const fixed = input.recurring.reduce((a, e) => a + monthlyEquivalent(e, year, month), 0);

  const inMonth = input.transactions.filter((x) => x.date.slice(0, 7) === ym(year, month));
  const settlements = inMonth.filter((x) => x.isKlarnaSettlement).reduce((a, x) => a + x.amountCents, 0);
  const itemized = inMonth.filter((x) => x.source === 'klarna').reduce((a, x) => a + x.amountCents, 0);
  const unexplained = Math.max(0, settlements - itemized);
  const direct = inMonth
    .filter((x) => !x.isKlarnaSettlement && !x.matchedRecurringId)
    .reduce((a, x) => a + x.amountCents, 0);
  const variable = direct + unexplained;

  return {
    netIncome, fixed, variable,
    klarna: { settlements, itemized, unexplained },
    remaining: netIncome - fixed - variable,
  };
}
