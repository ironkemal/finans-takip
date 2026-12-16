import type { RecurringExpense, Transaction } from './types';

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 4);

/**
 * Banka satırı bir sabit gideri mi ödüyor? Etiket kelime kesişimi + tutar ±%5.
 * Eşleşirse sabit giderin id'sini döner (çift sayımı önlemek için).
 */
export function matchRecurring(tx: Pick<Transaction, 'label' | 'amountCents'>, recurring: RecurringExpense[]): string | undefined {
  const txWords = new Set(words(tx.label));
  for (const r of recurring) {
    const tol = r.amountCents * 0.05;
    if (Math.abs(tx.amountCents - r.amountCents) > tol) continue;
    if (words(r.label).some((w) => txWords.has(w))) return r.id;
  }
  return undefined;
}
