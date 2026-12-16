import { estimateNet, resolveIncome } from '../../src/domain/netGross';
import { P2026 } from '../../src/domain/params/2026';
import type { Profile } from '../../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};

test('50.000 € brüt → sosyal 10.875, net = brüt − sosyal − vergi', () => {
  const e = estimateNet(50000, 'employment', profile, P2026);
  expect(e.social).toBe(10875);
  expect(e.net).toBeCloseTo(50000 - 10875 - e.tax, 1);
  expect(e.tax).toBeGreaterThan(5000);
});

test('net → brüt → net gidiş-dönüş tutarlı', () => {
  const r = resolveIncome('employment', profile, P2026, { basis: 'net', period: 'monthly', amountCents: 300000 });
  expect(Math.abs(r.netMonthlyCents - 300000)).toBeLessThan(5);
  expect(r.grossMonthlyCents).toBeGreaterThan(400000);
  expect(r.grossYearlyCents).toBeCloseTo(r.grossMonthlyCents * 12, -2);
});

test('brüt girilince net hesaplanır; yıllık giriş aylığa bölünür', () => {
  const m = resolveIncome('employment', profile, P2026, { basis: 'gross', period: 'monthly', amountCents: 400000 });
  const y = resolveIncome('employment', profile, P2026, { basis: 'gross', period: 'yearly', amountCents: 4800000 });
  expect(m.netMonthlyCents).toBe(y.netMonthlyCents);
  expect(m.netMonthlyCents).toBeLessThan(400000);
});

test('bilinen kesintiler tahminin yerini alır: net + kesintiler = brüt', () => {
  const r = resolveIncome('employment', profile, P2026,
    { basis: 'net', period: 'monthly', amountCents: 280000 },
    { kvPvMonthlyCents: 38000, rvAvMonthlyCents: 42000, taxMonthlyCents: 60000 });
  expect(r.grossMonthlyCents).toBeGreaterThanOrEqual(280000 + 38000 + 42000 + 60000 - 5);
  expect(r.grossMonthlyCents).toBeLessThanOrEqual(280000 + 38000 + 42000 + 60000 + 5);
});

test('yalnız sağlık sigortası € biliniyorsa onu kullanır, geri kalanı tahmin', () => {
  const withKv = resolveIncome('employment', profile, P2026,
    { basis: 'gross', period: 'monthly', amountCents: 400000 }, { kvPvMonthlyCents: 50000 });
  const est = resolveIncome('employment', profile, P2026, { basis: 'gross', period: 'monthly', amountCents: 400000 });
  expect(withKv.netMonthlyCents).not.toBe(est.netMonthlyCents);
});

test('Werkstudent: yalnız RV, vergi ~0', () => {
  const r = resolveIncome('werkstudent', profile, P2026, { basis: 'gross', period: 'monthly', amountCents: 120000 });
  expect(r.socialMonthlyCents).toBe(Math.round((120000 * 12 * 0.093) / 12));
  expect(r.taxMonthlyCents).toBe(0);
});

test('Minijob: net = brüt', () => {
  const r = resolveIncome('minijob', profile, P2026, { basis: 'net', period: 'monthly', amountCents: 55600 });
  expect(r.grossMonthlyCents).toBe(55600);
});

test('UG kâr payı: net → brüt (%26,375 kesinti)', () => {
  const r = resolveIncome('ug_dividend', profile, P2026, { basis: 'net', period: 'yearly', amountCents: 7362500 });
  expect(Math.abs(r.grossYearlyCents - 10000000)).toBeLessThan(10);
});
