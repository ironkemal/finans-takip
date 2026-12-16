import { ctxFor, estimateNetMonthly, hourlyToMonthlyCents, resolveIncome, withResolved } from '../../src/domain/netGross';
import { P2026 } from '../../src/domain/params/2026';
import { baseProfile as profile } from '../helpers/profile';

const c = ctxFor(profile, P2026, '2026-06');

test('4.166,67 €/ay brüt: sosyal 906,25, net = brüt − sosyal − vergi', () => {
  const e = estimateNetMonthly(50000 / 12, 'employment', c);
  expect(e.social).toBeCloseTo(906.25, 1);
  expect(e.net).toBeCloseTo(50000 / 12 - e.social - e.tax, 1);
  expect(e.tax).toBeGreaterThan(400);
  expect(e.taxClass).toBe(1);
});

test('net → brüt → net gidiş-dönüş tutarlı', () => {
  const r = resolveIncome('employment', c, { basis: 'net', period: 'monthly', amountCents: 300000 });
  expect(Math.abs(r.netMonthlyCents - 300000)).toBeLessThan(5);
  expect(r.grossMonthlyCents).toBeGreaterThan(400000);
});

test('aylık ve yıllık giriş aynı neti verir', () => {
  const m = resolveIncome('employment', c, { basis: 'gross', period: 'monthly', amountCents: 400000 });
  const y = resolveIncome('employment', c, { basis: 'gross', period: 'yearly', amountCents: 4800000 });
  expect(m.netMonthlyCents).toBe(y.netMonthlyCents);
});

test('bilinen kesintiler tahminin yerini alır: net + kesintiler = brüt', () => {
  const k = ctxFor(profile, P2026, '2026-06', { deductions: { kvPvMonthlyCents: 38000, rvAvMonthlyCents: 42000, taxMonthlyCents: 60000 } });
  const r = resolveIncome('employment', k, { basis: 'net', period: 'monthly', amountCents: 280000 });
  expect(Math.abs(r.grossMonthlyCents - 420000)).toBeLessThanOrEqual(5);
});

test('Werkstudent 1.200 € (öğrenci sigortalı): yalnız indirgenmiş RV, Lohnsteuer 0', () => {
  const ws = ctxFor({ ...profile, healthInsurance: 'student', student: { enrolled: true, kind: 'erststudium' } }, P2026, '2026-06');
  const r = resolveIncome('werkstudent', ws, { basis: 'gross', period: 'monthly', amountCents: 120000 });
  // BE = 1,4316392269 × 1200 − 863,2784538 = 854,69 → × 9,3 % = 79,49
  expect(r.socialMonthlyCents).toBe(7949);
  expect(r.taxMonthlyCents).toBe(0);
});

test('Steuerklasse III, IV\'ten daha az keser; V daha çok', () => {
  const married = { ...profile, partner: { birthYear: 1996, churchMember: false, healthInsurance: 'gkv' as const, zusatzbeitragPct: 2.9,
    student: { enrolled: false, kind: 'none' as const }, marriageDate: '2025-01-01', sharedBudget: true } };
  const iv = estimateNetMonthly(4000, 'employment', ctxFor(married, P2026, '2026-06'));
  const iii = estimateNetMonthly(4000, 'employment', ctxFor({ ...married, taxClassMarried: 3 }, P2026, '2026-06'));
  const v = estimateNetMonthly(4000, 'employment', ctxFor({ ...married, taxClassMarried: 5 }, P2026, '2026-06'));
  expect(iii.tax).toBeLessThan(iv.tax);
  expect(v.tax).toBeGreaterThan(iv.tax);
});

test('Minijob: net = brüt − %3,6 RV', () => {
  const r = resolveIncome('minijob', c, { basis: 'gross', period: 'monthly', amountCents: 50000 });
  expect(r.netMonthlyCents).toBe(48200);
});

test('UG kâr payı: net → brüt (%26,375 kesinti)', () => {
  const r = resolveIncome('ug_dividend', c, { basis: 'net', period: 'yearly', amountCents: 7362500 });
  expect(Math.abs(r.grossYearlyCents - 10000000)).toBeLessThan(15);
});

test('saatlik ücret: 15 € × 20 saat → 1.300 €/ay brüt', () => {
  expect(hourlyToMonthlyCents(1500, 20)).toBe(130000);
  const inc = withResolved({ id: 'w', kind: 'werkstudent', label: 'WS', startDate: '2026-01-01', hourlyRateCents: 1500, weeklyHours: 20 }, profile, P2026);
  expect(inc.grossMonthlyCents).toBe(130000);
});
