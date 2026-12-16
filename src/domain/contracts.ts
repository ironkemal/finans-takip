import type { Cents } from './money';
import { expenseAmountAt } from './changes';
import { activeInMonth, addMonths } from './months';
import type { RecurringExpense } from './types';

/** Ödeme aralığı (ay); tek seferlikte 0. */
export function intervalMonths(i: RecurringExpense['interval']): number {
  return i === 'monthly' ? 1 : i === 'quarterly' ? 3 : i === 'halfyearly' ? 6 : i === 'yearly' ? 12 : 0;
}

const monthsBetween = (fromYm: string, toYm: string) =>
  (Number(toYm.slice(0, 4)) - Number(fromYm.slice(0, 4))) * 12 + Number(toYm.slice(5, 7)) - Number(fromYm.slice(5, 7));

/** Bu ay ödeme günü mü? (başlangıç ayından itibaren interval adımlarıyla; bitişten sonra yok) */
export function isDue(e: RecurringExpense, ym: string): boolean {
  const start = e.startDate.slice(0, 7);
  if (!activeInMonth(e.startDate, e.endDate, ym)) return false;
  const n = intervalMonths(e.interval);
  if (n === 0) return ym === start;
  return monthsBetween(start, ym) % n === 0;
}

/**
 * Bütçede bu aya düşen tutar. Bölünmüş (spread) dönemsel ödemeler: tutar/ay sayısı, ödeme döneminin
 * kapsadığı her ay (başlangıçtan itibaren). Tek seferlik: yalnız ödeme ayında.
 */
export function monthShare(e: RecurringExpense, ym: string): { cents: Cents; spread: boolean; due: boolean } {
  const n = intervalMonths(e.interval);
  const due = isDue(e, ym);
  const amt = expenseAmountAt(e, ym);
  if (n <= 1) return { cents: due ? amt : 0, spread: false, due };
  if (e.spread === false) return { cents: due ? amt : 0, spread: false, due };
  // Bölünmüş: dönemi kapsayan aylar = başlangıçtan itibaren, son ödeme döneminin sonuna kadar.
  const start = e.startDate.slice(0, 7);
  if (ym < start) return { cents: 0, spread: true, due };
  const periodStart = addMonths(start, Math.floor(monthsBetween(start, ym) / n) * n);
  if (!isDue(e, periodStart)) return { cents: 0, spread: true, due };
  return { cents: Math.round(expenseAmountAt(e, periodStart) / n), spread: true, due };
}

/** Yılda ödenen toplam (vergi hesabı için gerçek ödeme ayları). */
export function paidInYear(e: RecurringExpense, year: number): Cents {
  let sum = 0;
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    if (isDue(e, ym)) sum += expenseAmountAt(e, ym);
  }
  return sum;
}

export interface ContractStatus {
  /** minTerm: asgari süre içinde; rolling: süre doldu, aylık feshedilebilir; ended: bitti; none: sözleşme bilgisi yok */
  phase: 'minTerm' | 'rolling' | 'ended' | 'none';
  /** Asgari sürenin son ayı (YYYY-MM). */
  minTermEnd?: string;
  /** Asgari süre sonunda bitirmek için en geç fesih ayı. */
  cancelBy?: string;
  /** Şimdi feshedilirse son ödeme ayı. */
  earliestEnd?: string;
}

/**
 * Sözleşme durumu. 1.3.2022'den beri (Gesetz für faire Verbraucherverträge; telekomda TKG §56):
 * asgari süre en fazla 24 ay; süre dolunca sözleşme süresiz devam eder ve en fazla 1 ay önceden feshedilir.
 */
export function contractStatus(e: RecurringExpense, todayYm: string): ContractStatus {
  if (e.endDate && e.endDate.slice(0, 7) < todayYm) return { phase: 'ended' };
  if (!e.contract || e.contract.minTermMonths <= 0) return { phase: 'none' };
  const start = e.startDate.slice(0, 7);
  const minTermEnd = addMonths(start, e.contract.minTermMonths - 1);
  const notice = Math.max(0, e.contract.noticeMonths);
  if (todayYm <= minTermEnd) {
    const cancelBy = addMonths(minTermEnd, -notice);
    // Fesih süresi kaçtıysa sözleşme süresiz devam eder → bugünden itibaren 1 ay.
    const earliestEnd = todayYm <= cancelBy ? minTermEnd : addMonths(todayYm, 1);
    return { phase: 'minTerm', minTermEnd, cancelBy, earliestEnd: earliestEnd > minTermEnd ? earliestEnd : minTermEnd };
  }
  return { phase: 'rolling', minTermEnd, earliestEnd: addMonths(todayYm, Math.min(notice, 1)) };
}
