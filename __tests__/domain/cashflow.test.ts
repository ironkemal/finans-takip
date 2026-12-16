import { monthlyCashflow } from '../../src/domain/cashflow';
import { computeTax } from '../../src/domain/taxEngine';
import type { Profile, TaxInput, Transaction } from '../../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};
const tx = (id: string, amountCents: number, o: Partial<Transaction>): Transaction => ({
  id, date: '2026-05-10', amountCents, label: id, category: 'other', source: 'manual',
  assignment: 'private', businessSharePct: 0, isKlarnaSettlement: false, ...o,
});
const mk = (transactions: Transaction[]): TaxInput => ({
  profile, transactions, recurring: [
    { id: 'r', label: 'Kira', amountCents: 50000, interval: 'monthly', startDate: '2026-01-01',
      category: 'rent', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }],
  incomes: [{ id: 'j', kind: 'employment', label: 'Maaş', grossMonthlyCents: 400000, startDate: '2026-01-01' }],
});

test('Klarna: 45 € kalem + 100 € mutabakat → açıklanmayan 55, değişken 100 (çift sayım yok)', () => {
  const input = mk([
    tx('a', 500, { source: 'klarna' }), tx('b', 1500, { source: 'klarna' }), tx('c', 2500, { source: 'klarna' }),
    tx('s', 10000, { source: 'sparkasse_csv', isKlarnaSettlement: true }),
  ]);
  const cf = monthlyCashflow(input, computeTax(input), 2026, 5);
  expect(cf.klarna).toEqual({ settlements: 10000, itemized: 4500, unexplained: 5500 });
  expect(cf.variable).toBe(10000);
});

test('mutabakat kalemlerden küçükse açıklanmayan 0', () => {
  const input = mk([tx('a', 4500, { source: 'klarna' }), tx('s', 4000, { isKlarnaSettlement: true })]);
  const cf = monthlyCashflow(input, computeTax(input), 2026, 5);
  expect(cf.klarna.unexplained).toBe(0);
  expect(cf.variable).toBe(4500);
});

test('sabit gider ve kalan', () => {
  const input = mk([]);
  const cf = monthlyCashflow(input, computeTax(input), 2026, 5);
  expect(cf.fixed).toBe(50000);
  expect(cf.netIncome).toBeGreaterThan(200000);
  expect(cf.netIncome).toBeLessThan(400000);
  expect(cf.remaining).toBe(cf.netIncome - 50000);
});

test('recurring ile eşleşmiş işlem çift sayılmaz', () => {
  const input = mk([tx('m', 50000, { source: 'sparkasse_csv', matchedRecurringId: 'r' })]);
  expect(monthlyCashflow(input, computeTax(input), 2026, 5).variable).toBe(0);
});

test('net girilmişse nakit akışında aynen kullanılır', () => {
  const input = mk([]);
  input.incomes = [{ id: 'j', kind: 'employment', label: 'Maaş', grossMonthlyCents: 500000, netMonthlyCents: 310000, startDate: '2026-01-01' }];
  const cf = monthlyCashflow(input, computeTax(input), 2026, 5);
  expect(cf.netIncome).toBe(310000);
  expect(cf.remaining).toBe(310000 - 50000);
});

test('işe başlamadan önceki ay net 0', () => {
  const input = mk([]);
  input.incomes = [{ id: 'j', kind: 'employment', label: 'Maaş', grossMonthlyCents: 500000, netMonthlyCents: 310000, startDate: '2026-07-01' }];
  expect(monthlyCashflow(input, computeTax(input), 2026, 5).netIncome).toBe(0);
});
