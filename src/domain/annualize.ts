import type { Cents } from './money';
import type { IncomeSource, RecurringExpense } from './types';
import { DEDUCTION_RULES, deductibleCents } from './deductions';

/** Verilen yılda [start, end] aralığında kaç takvim ayı aktif (0–12). */
export function activeMonths(startDate: string | undefined, endDate: string | undefined, year: number): number {
  const lo = startDate ? Math.max(0, startDate.slice(0, 4) < String(year) ? 0 : startDate.slice(0, 4) > String(year) ? 12 : Number(startDate.slice(5, 7)) - 1) : 0;
  const hi = endDate ? (endDate.slice(0, 4) > String(year) ? 11 : endDate.slice(0, 4) < String(year) ? -1 : Number(endDate.slice(5, 7)) - 1) : 11;
  return Math.max(0, hi - lo + 1);
}

export function yearlyAmount(e: RecurringExpense, year: number): Cents {
  const n = activeMonths(e.startDate, e.endDate, year);
  if (n === 0) return 0;
  if (e.interval === 'monthly') return e.amountCents * n;
  if (e.interval === 'quarterly') return e.amountCents * Math.ceil(n / 3);
  return e.amountCents;
}

export function incomeYearly(i: IncomeSource, year: number): Cents {
  const n = activeMonths(i.startDate, i.endDate, year);
  if (n === 0) return 0;
  if (i.grossYearlyCents !== undefined) return Math.round((i.grossYearlyCents * n) / 12);
  if (i.grossMonthlyCents !== undefined) return i.grossMonthlyCents * n;
  if (i.kind === 'business' && i.business) return Math.round((i.business.expectedRevenueYearlyCents * n) / 12);
  return 0;
}

/** Bir sabit giderin yıllık düşülebilir kısmı; kategori üst sınırı (aylık €) uygulanır. */
export function deductibleYearly(e: RecurringExpense, year: number): Cents {
  const raw = deductibleCents(yearlyAmount(e, year), e.assignment, e.businessSharePct);
  const cap = DEDUCTION_RULES[e.category].capMonthlyEuro;
  if (cap === undefined) return raw;
  return Math.min(raw, Math.round(cap * 100 * activeMonths(e.startDate, e.endDate, year)));
}
