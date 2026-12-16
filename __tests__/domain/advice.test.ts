import { advise } from '../../src/domain/advice';
import { computeTax } from '../../src/domain/taxEngine';
import type { Profile, TaxInput } from '../../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};
const base: TaxInput = {
  profile, transactions: [],
  incomes: [{ id: 'j', kind: 'employment', label: 'Maaş', grossYearlyCents: 5000000, startDate: '2026-01-01' }],
  recurring: [{ id: 'ai', label: 'ChatGPT', amountCents: 2000, interval: 'monthly', startDate: '2026-01-01',
    category: 'software_ai', assignment: 'private', businessSharePct: 0, paidVia: 'klarna' }],
};

test('özel atanmış AI aboneliği için iş gideri önerisi ve etkisi', () => {
  const a = advise(base, computeTax(base));
  const tip = a.find((x) => x.id === 'reassign:ai');
  expect(tip).toBeDefined();
  expect(tip!.impactCents!).toBeGreaterThan(5000); // 240 € × ~%30 ≈ 70 €
});

test('Werbungskosten Pauschbetrag altında bilgi verir', () => {
  expect(advise(base, computeTax(base)).some((x) => x.id === 'wk-below')).toBe(true);
});

test('Kleinunternehmer sınırı aşılırsa uyarır', () => {
  const input: TaxInput = { ...base, incomes: [...base.incomes, { id: 'b', kind: 'business', label: 'Yazılım',
    startDate: '2026-01-01', business: { type: 'gewerbe', expectedRevenueYearlyCents: 12000000, hebesatzPct: 400,
      kleinunternehmer: true, previousYearRevenueCents: 3000000 } }] };
  const a = advise(input, computeTax(input));
  expect(a.some((x) => x.id === 'klein:b' && x.severity === 'warn')).toBe(true);
  expect(a.some((x) => x.id === 'vorauszahlung')).toBe(true);
});
