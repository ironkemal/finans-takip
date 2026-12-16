import { activeMonths, yearlyAmount, incomeYearly, deductibleYearly } from '../../src/domain/annualize';
import type { RecurringExpense, IncomeSource } from '../../src/domain/types';

const base: RecurringExpense = {
  id: '1', label: 'x', amountCents: 1000, interval: 'monthly', startDate: '2026-03-01',
  category: 'software_ai', assignment: 'business', businessSharePct: 100, paidVia: 'klarna',
};

test('1 Mart başlangıç, aylık 10 € → 10 ay', () => expect(yearlyAmount(base, 2026)).toBe(10000));
test('yıllık 120 €', () => expect(yearlyAmount({ ...base, interval: 'yearly', amountCents: 12000 }, 2026)).toBe(12000));
test('endDate 30 Haziran → 6 ay', () => {
  expect(yearlyAmount({ ...base, startDate: '2026-01-01', endDate: '2026-06-30' }, 2026)).toBe(6000);
});
test('başlamamış gider 0', () => expect(yearlyAmount({ ...base, startDate: '2027-01-01' }, 2026)).toBe(0));
test('geçmiş yılda başlayıp devam eden 12 ay', () => expect(activeMonths('2024-05-01', undefined, 2026)).toBe(12));
test('3 aylık: 10 ay → 4 ödeme', () => expect(yearlyAmount({ ...base, interval: 'quarterly' }, 2026)).toBe(4000));
test('telefon 50 €/ay employment %20 cap 20 → 120 €/yıl', () => {
  const phone: RecurringExpense = { ...base, startDate: '2026-01-01', amountCents: 5000,
    category: 'phone_internet', assignment: 'employment', businessSharePct: 20 };
  expect(deductibleYearly(phone, 2026)).toBe(12000);
});
test('özel atama → düşülebilir 0', () => {
  expect(deductibleYearly({ ...base, assignment: 'private' }, 2026)).toBe(0);
});
test('gelir: aylık × aktif ay, yıllık orantılı', () => {
  const i: IncomeSource = { id: 'i', kind: 'employment', label: 'm', grossMonthlyCents: 400000, startDate: '2026-07-01' };
  expect(incomeYearly(i, 2026)).toBe(2400000);
  expect(incomeYearly({ ...i, grossMonthlyCents: undefined, grossYearlyCents: 4800000, startDate: '2026-07-01' }, 2026)).toBe(2400000);
});
