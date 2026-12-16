import { matchRecurring } from '../../src/domain/matching';
import type { RecurringExpense } from '../../src/domain/types';

const rent: RecurringExpense = {
  id: 'rent', label: 'Miete Wohnung', amountCents: 123456, interval: 'monthly', startDate: '2026-01-01',
  category: 'rent', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse',
};

test('etiket ve tutar uyuyorsa eşleşir', () => {
  expect(matchRecurring({ label: 'Miete Dezember', amountCents: 123456 }, [rent])).toBe('rent');
  expect(matchRecurring({ label: 'Miete', amountCents: 125000 }, [rent])).toBe('rent'); // ±%5 içinde
});
test('tutar farklıysa ya da etiket uymuyorsa eşleşmez', () => {
  expect(matchRecurring({ label: 'Miete', amountCents: 90000 }, [rent])).toBeUndefined();
  expect(matchRecurring({ label: 'REWE Markt', amountCents: 123456 }, [rent])).toBeUndefined();
});
