import { budgetRange, monthBudget, type BudgetInput } from '../../src/domain/budget';
import { effectiveIncome, expenseAmountAt, monthFraction, payLagOf, resolveIncomeFull } from '../../src/domain/changes';
import { monthShare } from '../../src/domain/contracts';
import { incomeInMonth } from '../../src/domain/incomeMonth';
import { getParams } from '../../src/domain/params';
import { applyScenarioItem } from '../../src/domain/scenario';
import type { IncomeSource, RecurringExpense, ScenarioItem } from '../../src/domain/types';
import { baseProfile as profile } from '../helpers/profile';

const { params: p } = getParams(2026);
const gross: IncomeSource = { id: 'g', kind: 'employment', label: 'Maaş', startDate: '2026-01-01', grossMonthlyCents: 300000, payLag: 0 };
const rent: RecurringExpense = { id: 'r', label: 'Kira', amountCents: 80000, interval: 'monthly', startDate: '2026-01-01',
  category: 'rent', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' };
const mk = (o: Partial<BudgetInput> = {}): BudgetInput => ({ profile, transactions: [], actuals: [], incomes: [gross], recurring: [rent], ...o });

describe('maaşın yattığı ay', () => {
  test('çalışan gelirlerinde varsayılan sonraki ay, diğerlerinde aynı ay', () => {
    expect(payLagOf({ kind: 'employment' })).toBe(1);
    expect(payLagOf({ kind: 'werkstudent' })).toBe(1);
    expect(payLagOf({ kind: 'business' })).toBe(0);
    expect(payLagOf({ kind: 'employment', payLag: 0 })).toBe(0);
  });
});

describe('kısmi ay', () => {
  test('15 Eylül başlangıç (30 gün): 16/30', () => {
    expect(monthFraction({ ...gross, startDate: '2026-09-15' }, '2026-09')).toBeCloseTo(16 / 30, 5);
    expect(monthFraction({ ...gross, startDate: '2026-09-15' }, '2026-10')).toBe(1);
    expect(monthFraction({ ...gross, kind: 'business', startDate: '2026-09-15' }, '2026-09')).toBe(1);
  });
  test('neti ve vergiyi gün oranında azaltır', () => {
    const full = incomeInMonth(gross, '2026-09', profile, p)!;
    const part = incomeInMonth({ ...gross, startDate: '2026-09-16' }, '2026-09', profile, p)!;
    expect(part.netCents).toBe(Math.round(full.netCents * 0.5));
    expect(part.est.tax).toBeCloseTo(full.est.tax * 0.5, 1);
  });
});

describe('zam / değişiklik', () => {
  const raised: IncomeSource = { ...gross, changes: [{ from: '2026-07', entry: { basis: 'gross', period: 'monthly', amountCents: 350000 } }] };
  test('değişiklik ayından itibaren yeni brüt', () => {
    expect(incomeInMonth(raised, '2026-06', profile, p)!.gross).toBe(3000);
    expect(incomeInMonth(raised, '2026-07', profile, p)!.gross).toBe(3500);
    expect(monthBudget(mk({ incomes: [raised] }), '2026-08').income).toBeGreaterThan(monthBudget(mk(), '2026-08').income + 20000);
  });
  test('net girilen zam brüte çözülür; bordro kesintileri artık tahmin', () => {
    const inc: IncomeSource = { ...gross, deductions: { taxMonthlyCents: 1000 },
      changes: [{ from: '2026-07', entry: { basis: 'net', period: 'monthly', amountCents: 250000 } }] };
    const r = resolveIncomeFull(inc, profile, p, '2026-05');
    expect(r.changes![0].grossMonthlyCents).toBeGreaterThan(330000);
    expect(effectiveIncome(r, '2026-07').deductions).toBeUndefined();
    expect(incomeInMonth(r, '2026-07', profile, p)!.netCents).toBe(250000);
  });
  test('saatlik: ücret ve saat değişimi', () => {
    const ws: IncomeSource = { id: 'w', kind: 'werkstudent', label: 'WS', startDate: '2026-01-01', hourlyRateCents: 1500, weeklyHours: 20,
      changes: [{ from: '2026-10', weeklyHours: 10 }, { from: '2026-11', hourlyRateCents: 1800 }] };
    expect(incomeInMonth(ws, '2026-09', profile, p)!.gross).toBeCloseTo(15 * 20 * 52 / 12, 1);
    expect(incomeInMonth(ws, '2026-10', profile, p)!.gross).toBeCloseTo(15 * 10 * 52 / 12, 1);
    // Kasım: değişiklikler birikimli → 18 €/saat × 10 saat.
    expect(incomeInMonth(ws, '2026-11', profile, p)!.gross).toBeCloseTo(18 * 10 * 52 / 12, 1);
  });
  test('gider fiyat değişikliği', () => {
    const e = { ...rent, changes: [{ from: '2026-09', amountCents: 85000 }] };
    expect(expenseAmountAt(e, '2026-08')).toBe(80000);
    expect(monthShare(e, '2026-09').cents).toBe(85000);
  });
});

describe('Planla: ekle / değiştir / kaldır', () => {
  const sc = (o: Partial<ScenarioItem>): ScenarioItem => ({ id: 's', label: 'x', type: 'income', monthlyCents: 0, start: '2026-07', active: true, ...o });

  test('değiştir: eşin zammı (brüt) sadece senaryoda, bitişte eski tutara döner', () => {
    const s = sc({ op: 'change', refId: 'g', incomeChange: { entry: { basis: 'gross', period: 'monthly', amountCents: 400000 } }, end: '2026-09' });
    const a = applyScenarioItem([gross], [rent], s, profile);
    const inc = a.incomes[0];
    expect(incomeInMonth(inc, '2026-06', profile, p)!.gross).toBe(3000);
    expect(incomeInMonth(inc, '2026-08', profile, p)!.gross).toBe(4000);
    expect(incomeInMonth(inc, '2026-10', profile, p)!.gross).toBe(3000);
    expect(a.affected).toEqual(['g']);
    expect(gross.changes).toBeUndefined(); // gerçek kayıt değişmez
  });

  test('kaldır: gider başlangıç ayından itibaren yok', () => {
    const a = applyScenarioItem([gross], [rent], sc({ op: 'remove', type: 'expense', refId: 'r', start: '2026-10' }), profile);
    expect(a.recurring[0].endDate).toBe('2026-09-30');
  });

  test('ekle: brüt girilen yeni iş vergiyle hesaplanır, sonraki ay yatar', () => {
    const s = sc({ op: 'add', incomeKind: 'employment', basis: 'gross', monthlyCents: 300000, label: 'Yeni iş', owner: 'self' });
    const input = mk({ incomes: [], recurring: [], scenario: [s] });
    const [jul, aug] = budgetRange(input, '2026-07', 2, '2026-06');
    expect(jul.income).toBe(0);
    expect(aug.incomeLines[0]).toMatchObject({ tag: 'scenario', workMonth: '2026-07' });
    expect(aug.income).toBeLessThan(250000);
    expect(aug.income).toBeGreaterThan(180000);
  });

  test('eski senaryo kaydı (op yok) aylık net ekler', () => {
    const input = mk({ scenario: [{ id: 'o', label: 'Araba', type: 'expense', monthlyCents: 30000, start: '2026-06', active: true }] });
    const b = monthBudget(input, '2026-06');
    expect(b.fixedLines.find((l) => l.tag === 'scenario')!.cents).toBe(30000);
  });
});
