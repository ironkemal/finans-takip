import { contractStatus, isDue, monthShare, paidInYear } from '../../src/domain/contracts';
import type { RecurringExpense } from '../../src/domain/types';

const e = (o: Partial<RecurringExpense>): RecurringExpense => ({
  id: 'x', label: 'x', amountCents: 1200, interval: 'monthly', startDate: '2026-02-15',
  category: 'other', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse', ...o,
});

test('3 aylık ödeme: başlangıçtan 3 ayda bir; yılda 4 kez (Şubat başlangıç → Şub, May, Ağu, Kas)', () => {
  const q = e({ interval: 'quarterly', amountCents: 5508 });
  expect(isDue(q, '2026-02')).toBe(true);
  expect(isDue(q, '2026-03')).toBe(false);
  expect(isDue(q, '2026-05')).toBe(true);
  expect(paidInYear(q, 2026)).toBe(4 * 5508);
});

test('bölünmüş dönemsel ödeme aylara yayılır; bölünmezse ödeme ayında', () => {
  const y = e({ interval: 'yearly', amountCents: 12000 });
  expect(monthShare(y, '2026-07')).toMatchObject({ cents: 1000, spread: true });
  expect(monthShare(y, '2026-01').cents).toBe(0); // başlangıçtan önce
  const due = e({ interval: 'yearly', amountCents: 12000, spread: false });
  expect(monthShare(due, '2026-02').cents).toBe(12000);
  expect(monthShare(due, '2026-07').cents).toBe(0);
});

test('tek seferlik: yalnız başlangıç ayında, tamamı', () => {
  const o = e({ interval: 'once', amountCents: 50000 });
  expect(monthShare(o, '2026-02').cents).toBe(50000);
  expect(monthShare(o, '2026-03').cents).toBe(0);
  expect(paidInYear(o, 2026)).toBe(50000);
  expect(paidInYear(o, 2027)).toBe(0);
});

test('bitiş tarihinden sonra ödeme yok', () => {
  const m = e({ endDate: '2026-06-30' });
  expect(paidInYear(m, 2026)).toBe(5 * 1200);
});

test('24 ay sözleşme: süre içinde fesih son ayı; sonra aylık feshedilebilir', () => {
  const c = e({ startDate: '2026-02-01', contract: { minTermMonths: 24, noticeMonths: 1 } });
  expect(contractStatus(c, '2026-12')).toMatchObject({ phase: 'minTerm', minTermEnd: '2028-01', cancelBy: '2027-12', earliestEnd: '2028-01' });
  expect(contractStatus(c, '2028-03')).toMatchObject({ phase: 'rolling', earliestEnd: '2028-04' });
  expect(contractStatus(e({}), '2026-12').phase).toBe('none');
  expect(contractStatus(e({ endDate: '2026-05-31' }), '2026-12').phase).toBe('ended');
});
