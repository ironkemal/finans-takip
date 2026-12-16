import { budgetRange, monthBudget, type BudgetInput } from '../../src/domain/budget';
import type { IncomeSource, Partner, Transaction } from '../../src/domain/types';
import { baseProfile as profile } from '../helpers/profile';

const tx = (id: string, amountCents: number, o: Partial<Transaction> = {}): Transaction => ({
  id, date: '2026-05-10', amountCents, label: id, category: 'other', source: 'manual',
  assignment: 'private', businessSharePct: 0, isKlarnaSettlement: false, ...o,
});
const job: IncomeSource = { id: 'j', kind: 'employment', label: 'Maaş', startDate: '2026-01-01',
  entry: { basis: 'net', period: 'monthly', amountCents: 250000 }, grossMonthlyCents: 362000 };
const mk = (o: Partial<BudgetInput> = {}): BudgetInput => ({
  profile, transactions: [], actuals: [], incomes: [job],
  recurring: [{ id: 'r', label: 'Kira', amountCents: 50000, interval: 'monthly', startDate: '2026-01-01',
    category: 'rent', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }],
  ...o,
});

test('Klarna: 45 € kalem + 100 € mutabakat → değişken 100 (çift sayım yok)', () => {
  const b = monthBudget(mk({ transactions: [
    tx('a', 500, { source: 'klarna' }), tx('b', 1500, { source: 'klarna' }), tx('c', 2500, { source: 'klarna' }),
    tx('s', 10000, { source: 'sparkasse_csv', isKlarnaSettlement: true }),
  ] }), '2026-05');
  expect(b.klarna).toEqual({ settlements: 10000, itemized: 4500, unexplained: 5500 });
  expect(b.variable).toBe(10000);
});

test('birikim = net gelir − sabit − değişken; Sparquote', () => {
  const b = monthBudget(mk({ transactions: [tx('x', 30000)] }), '2026-05');
  expect(b.income).toBe(250000); // net girildi → aynen
  expect(b.fixed).toBe(50000);
  expect(b.saved).toBe(b.income - 50000 - 30000);
  expect(b.savingsRate).toBeCloseTo(b.saved / b.income, 5);
});

test('o ay girilen gerçek net (saatle değişen maaş) tahminin yerine geçer', () => {
  const b = monthBudget(mk({ actuals: [{ incomeId: 'j', month: '2026-05', netCents: 210000 }] }), '2026-05');
  expect(b.incomeLines[0]).toMatchObject({ cents: 210000, tag: 'actual' });
  expect(monthBudget(mk(), '2026-06').incomeLines[0].tag).toBeUndefined();
});

test('yıllık gider aylık paya bölünür (kenara ayırma)', () => {
  const b = monthBudget(mk({ recurring: [{ id: 'k', label: 'KFZ', amountCents: 60000, interval: 'yearly', startDate: '2026-01-01',
    category: 'insurance_liability', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }] }), '2026-05');
  expect(b.fixedLines[0]).toMatchObject({ cents: 5000, spread: true });
});

test('öğrenci sigortası otomatik sabit gider; partnerin geliri ortak bütçede', () => {
  const pt: Partner = { birthYear: 1997, churchMember: false, healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
    student: { enrolled: false, kind: 'none' }, sharedBudget: true };
  const input = mk({
    profile: { ...profile, healthInsurance: 'student', zusatzbeitragPct: 2.69, partner: pt },
    incomes: [job, { id: 'p', kind: 'employment', label: 'Eş', owner: 'partner', grossMonthlyCents: 350000, startDate: '2026-04-01' }],
  });
  const mar = monthBudget(input, '2026-03');
  const apr = monthBudget(input, '2026-04');
  expect(mar.fixedLines.find((l) => l.key === 'auto:ins:self')!.cents).toBe(14629);
  expect(mar.incomeLines.some((l) => l.incomeId === 'p')).toBe(false);
  expect(apr.incomeLines.some((l) => l.incomeId === 'p')).toBe(true);
  const separate = monthBudget({ ...input, profile: { ...input.profile, partner: { ...pt, sharedBudget: false } } }, '2026-04');
  expect(separate.incomeLines.some((l) => l.incomeId === 'p')).toBe(false);
});

test('Kindergeld doğum ayından itibaren gelir', () => {
  const input = mk({ profile: { ...profile, children: [{ birthYear: 2026, birthMonth: 6 }] } });
  expect(monthBudget(input, '2026-05').incomeLines.some((l) => l.key === 'auto:kindergeld')).toBe(false);
  expect(monthBudget(input, '2026-06').incomeLines.find((l) => l.key === 'auto:kindergeld')!.cents).toBe(25900);
});

test('evlilikten sonra (IV/IV→III) brüt girilmiş maaşın neti değişir', () => {
  const pt: Partner = { birthYear: 1997, churchMember: false, healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
    student: { enrolled: false, kind: 'none' }, sharedBudget: true, marriageDate: '2027-01-08' };
  const gross: IncomeSource = { id: 'g', kind: 'employment', label: 'Maaş', startDate: '2026-01-01', grossMonthlyCents: 400000 };
  const input = mk({ profile: { ...profile, partner: pt, taxClassMarried: 3 }, incomes: [gross] });
  const dec = monthBudget(input, '2026-12').income;
  const jan = monthBudget(input, '2027-01').income;
  expect(jan).toBeGreaterThan(dec + 20000);
});

test('senaryo: gelecek aylara yeni gelir/gider eklenir; değişken harcama ortalamayla tahmin edilir', () => {
  const input = mk({
    transactions: [tx('a', 20000, { date: '2026-03-05' }), tx('b', 40000, { date: '2026-04-05' })],
    scenario: [{ id: 's', label: 'Araba', type: 'expense', monthlyCents: 30000, start: '2026-06', active: true }],
  });
  const [may, jun] = budgetRange(input, '2026-05', 2, '2026-04');
  expect(may.variableEstimated).toBe(true);
  expect(may.variable).toBe(30000);
  expect(jun.fixedLines.some((l) => l.tag === 'scenario')).toBe(true);
  expect(jun.saved).toBe(may.saved - 30000);
});

test('serbest iş: aylık vergi rezervi ayrılır', () => {
  const input = mk({ incomes: [job, { id: 'b', kind: 'business', label: 'Yazılım', startDate: '2026-01-01',
    business: { type: 'freiberuf', expectedRevenueYearlyCents: 2400000, hebesatzPct: 0, kleinunternehmer: true, previousYearRevenueCents: 0 } }] });
  const [m] = budgetRange(input, '2026-05', 1, '2026-05');
  expect(m.reserve).toBeGreaterThan(30000);
  expect(m.income).toBe(250000 + 200000);
});
