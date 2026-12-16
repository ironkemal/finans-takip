import { computeTax } from '../../src/domain/taxEngine';
import { marginalRate } from '../../src/domain/tariff';
import { P2026 } from '../../src/domain/params/2026';
import type { IncomeSource, Profile, RecurringExpense, TaxInput, Transaction } from '../../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};
const job = (grossYearly: number): IncomeSource => ({
  id: 'job', kind: 'employment', label: 'Maaş', grossYearlyCents: grossYearly * 100, startDate: '2026-01-01',
});
const ai = (): RecurringExpense => ({
  id: 'ai', label: 'AI', amountCents: 4000, interval: 'monthly', startDate: '2026-01-01',
  category: 'software_ai', assignment: 'business', businessSharePct: 100, paidVia: 'klarna',
});
const input = (o: Partial<TaxInput>): TaxInput => ({
  profile, incomes: [], recurring: [], transactions: [] as Transaction[], ...o,
});

test('1) bekar 50.000 €, gider yok → iade ≈ 0', () => {
  const r = computeTax(input({ incomes: [job(50000)] }));
  expect(Math.abs(r.refund)).toBeLessThan(50);
  expect(r.splitting).toBe(false);
  expect(r.zvE).toBe(38684);
  expect(r.withheld.estimated).toBe(true);
});

test('2) maaş + işletme zararı (AI aboneliği) → iade ≈ 480 × marjinal oran', () => {
  const base = computeTax(input({ incomes: [job(50000)] }));
  const r = computeTax(input({ incomes: [job(50000)], recurring: [ai()] }));
  expect(r.verlustausgleich).toBe(480);
  const expected = 480 * marginalRate(base.zvE, P2026, false);
  expect(r.refund).toBeGreaterThan(0);
  expect(Math.abs(r.refund - expected)).toBeLessThan(8);
});

test('3) öğrenci Erststudium + Werkstudent 15.000 € → vergi 0, masraf etkisiz', () => {
  const r = computeTax(input({
    profile: { ...profile, student: { enrolled: true, kind: 'erststudium' } },
    incomes: [{ id: 'w', kind: 'werkstudent', label: 'WS', grossYearlyCents: 1500000, startDate: '2026-01-01' }],
    recurring: [{ id: 's', label: 'Harç', amountCents: 150000, interval: 'yearly', startDate: '2026-01-01',
      category: 'study_fees', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }],
  }));
  expect(r.est).toBe(0);
  expect(r.notes.some((n) => n.includes('Erststudium'))).toBe(true);
});

test('4a) Zweitstudium masrafı gelir yokken zarar → Verlustvortrag', () => {
  const r = computeTax(input({
    profile: { ...profile, student: { enrolled: true, kind: 'zweitstudium' } },
    recurring: [{ id: 's', label: 'Harç', amountCents: 150000, interval: 'yearly', startDate: '2026-01-01',
      category: 'study_fees', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }],
  }));
  expect(r.verlustvortrag).toBe(1500);
});

test('4b) Zweitstudium masrafı maaşla birlikte Werbungskosten olur', () => {
  const r = computeTax(input({
    profile: { ...profile, student: { enrolled: true, kind: 'zweitstudium' } },
    incomes: [job(30000)],
    recurring: [{ id: 's', label: 'Harç', amountCents: 300000, interval: 'yearly', startDate: '2026-01-01',
      category: 'study_fees', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }],
  }));
  expect(r.werbungskosten.used).toBe(3000);
  expect(r.refund).toBeGreaterThan(300);
});

test('5) evli, eş gelirsiz, 60.000 € → Splitting, bekardan düşük vergi', () => {
  const single = computeTax(input({ incomes: [job(60000)] }));
  const married = computeTax(input({
    profile: { ...profile, maritalStatus: 'married',
      spouse: { churchMember: false, employed: false, grossYearlyCents: 0, withheldLohnsteuerCents: 0 } },
    incomes: [job(60000)],
  }));
  expect(married.splitting).toBe(true);
  expect(married.est).toBeLessThan(single.est);
});

test('6) Gewerbe kârı 60.000 + maaş 50.000, Hebesatz 400', () => {
  const r = computeTax(input({
    incomes: [job(50000), { id: 'b', kind: 'business', label: 'Yazılım', startDate: '2026-01-01',
      business: { type: 'gewerbe', expectedRevenueYearlyCents: 6000000, hebesatzPct: 400,
        kleinunternehmer: false, previousYearRevenueCents: 0 } }],
  }));
  expect(r.gewerbe.gewSt).toBe(4968);
  expect(r.gewerbe.anrechnung).toBeLessThanOrEqual(r.est);
  expect(r.notes.some((n) => n.includes('Vorauszahlung'))).toBe(true);
});

test('Klarna mutabakat kayıtları vergiye girmez', () => {
  const tx: Transaction = { id: 't', date: '2026-03-01', amountCents: 10000, label: 'Klarna', category: 'software_ai',
    source: 'sparkasse_csv', assignment: 'business', businessSharePct: 100, isKlarnaSettlement: true };
  const r = computeTax(input({ incomes: [job(50000)], transactions: [tx] }));
  expect(r.verlustausgleich).toBe(0);
});

test('çalışma düzeni: haftada 4 gün evden, 1 gün ofis (20 km) → homeoffice + yol Werbungskosten', () => {
  const withPattern: IncomeSource = { ...job(50000), workPattern: { officeDaysPerWeek: 1, homeDaysPerWeek: 4, commuteKm: 20, weeksPerYear: 46 } };
  const r = computeTax(input({ incomes: [withPattern] }));
  const items = Object.fromEntries(r.werbungskosten.items.map((i) => [i.label, i.amount]));
  expect(items.Homeoffice).toBe(1104); // 4 × 46 × 6 €
  expect(items.Fahrtkosten).toBeCloseTo(46 * 20 * 0.38, 1); // 2026: ilk km'den 0,38
  expect(r.werbungskosten.used).toBeGreaterThan(1230);
});

test('kilometre bilinmiyorsa yalnız homeoffice sayılır', () => {
  const p: IncomeSource = { ...job(50000), workPattern: { officeDaysPerWeek: 1, homeDaysPerWeek: 4, commuteKm: 0, weeksPerYear: 46 } };
  const r = computeTax(input({ incomes: [p] }));
  expect(r.werbungskosten.items.some((i) => i.label === 'Fahrtkosten')).toBe(false);
  expect(r.werbungskosten.items.some((i) => i.label === 'Homeoffice')).toBe(true);
});

test('Homeoffice-Pauschale yılda 1.260 € ile sınırlı', () => {
  const p: IncomeSource = { ...job(50000), workPattern: { officeDaysPerWeek: 0, homeDaysPerWeek: 5, commuteKm: 0, weeksPerYear: 48 } };
  const r = computeTax(input({ incomes: [p] }));
  expect(r.werbungskosten.items.find((i) => i.label === 'Homeoffice')!.amount).toBe(1260);
});

test('2025: ilk 20 km 0,30 €', () => {
  const p: IncomeSource = { ...job(50000), startDate: '2025-01-01', workPattern: { officeDaysPerWeek: 2, homeDaysPerWeek: 0, commuteKm: 10, weeksPerYear: 46 } };
  const r = computeTax(input({ profile: { ...profile, taxYear: 2025 }, incomes: [p] }));
  expect(r.werbungskosten.items.find((i) => i.label === 'Fahrtkosten')!.amount).toBeCloseTo(92 * 10 * 0.3, 1);
});

test('bordrodan bilinen vergi kesintisi tahminin yerine geçer', () => {
  const known: IncomeSource = { ...job(50000), deductions: { taxMonthlyCents: 100000 } }; // 1.000 €/ay = 12.000 €/yıl
  const r = computeTax(input({ incomes: [known] }));
  expect(r.withheld.estimated).toBe(false);
  expect(r.withheld.lohnsteuer).toBe(12000);
  expect(r.refund).toBeGreaterThan(0); // 12.000 € kesilmiş, gerçek vergi çok daha düşük
});

test('bilinen sağlık sigortası tutarı Vorsorge ve sosyal toplamı değiştirir', () => {
  const base = computeTax(input({ incomes: [job(50000)] }));
  const known = computeTax(input({ incomes: [{ ...job(50000), deductions: { kvPvMonthlyCents: 60000 } }] }));
  expect(known.social.total).toBeGreaterThan(base.social.total);
});
