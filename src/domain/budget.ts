import { actualKey, actualsMap, incomeInMonth } from './incomeMonth';
import { addMonths, monthsOfYear, ymYear } from './months';
import type { Cents } from './money';
import { getParams } from './params';
import { personOf, ownInsuranceMonthlyCents } from './person';
import { normalizeInput } from './migrate';
import { computeTax } from './taxEngine';
import { monthShare } from './contracts';
import { payLagOf } from './changes';
import { applyScenario } from './scenario';
import type { ExpenseCategory, MonthActual, Owner, RecurringExpense, ScenarioItem, TaxInput } from './types';

/**
 * Aylık bütçe: gelir (net) − sabit giderler − vergi rezervi − değişken harcamalar = birikim.
 * Ana ekranın ve "Aylar" / "Planla" ekranlarının tek hesap kaynağı.
 */
export interface BudgetLine {
  key: string;
  label: string;
  cents: Cents;
  /** auto: uygulamanın eklediği (Kindergeld, öğrenci sigortası…); actual: o ay girilen gerçek tutar. */
  tag?: 'auto' | 'actual' | 'scenario' | 'estimate';
  incomeId?: string;
  recurringId?: string;
  owner?: Owner;
  /** Yıllık/çeyreklik giderin aylık payı mı (kenara ayırma). */
  spread?: boolean;
  /** Maaş bir sonraki ay yatıyorsa: hangi ayın çalışması (gerçek net bu aya girilir). */
  workMonth?: string;
}

export interface MonthBudget {
  month: string;
  incomeLines: BudgetLine[];
  income: Cents;
  fixedLines: BudgetLine[];
  fixed: Cents;
  reserveLines: BudgetLine[];
  reserve: Cents;
  variableByCategory: { category: ExpenseCategory; cents: Cents }[];
  variable: Cents;
  variableEstimated: boolean;
  klarna: { settlements: Cents; itemized: Cents; unexplained: Cents };
  saved: Cents;
  savingsRate: number | null;
}

export interface BudgetInput extends TaxInput {
  actuals: MonthActual[];
  scenario?: ScenarioItem[];
  /** prepare() sonrası: senaryonun eklediği/değiştirdiği kayıtlar. */
  scenarioAffected?: string[];
}

/** Eski veriyi taşır ve aktif senaryoları gelir/gider listesine uygular (tekrar çağırmak güvenli). */
export function prepareBudgetInput(raw: BudgetInput): BudgetInput {
  const input = { ...raw, ...normalizeInput(raw) };
  const items = input.scenario ?? [];
  if (!items.some((s) => s.active)) return { ...input, scenario: [] };
  const a = applyScenario(input.incomes, input.recurring, items, input.profile);
  return { ...input, incomes: a.incomes, recurring: a.recurring, scenario: [], scenarioAffected: [...(input.scenarioAffected ?? []), ...a.affected] };
}

const inBudget = (input: TaxInput, owner: Owner | undefined) =>
  (owner ?? 'self') === 'self' || (input.profile.partner?.sharedBudget ?? true);

function monthlyShare(e: RecurringExpense, month: string): { cents: Cents; spread: boolean } {
  const m = monthShare(e, month);
  return { cents: m.cents, spread: m.spread };
}

/** Kindergeld: doğum ayından 18 yaşını doldurduğu aya kadar (eğitimde 25'e uzayabilir — not). */
function kindergeldCents(input: TaxInput, month: string): Cents {
  const { params } = getParams(ymYear(month));
  const n = input.profile.children.filter((c) => {
    const born = `${c.birthYear}-${String(c.birthMonth ?? 1).padStart(2, '0')}`;
    const until = `${c.birthYear + 18}-${String(c.birthMonth ?? 1).padStart(2, '0')}`;
    return born <= month && month < until;
  }).length;
  return Math.round(n * params.kindergeldMonthly * 100);
}

/**
 * Serbest iş varsa aylık vergi rezervi: işletme geliriyle ve onsuz yıllık vergi farkı + GewSt, /12.
 * Yıl başına bir kez hesaplanır.
 */
export function businessReserveMonthly(raw: BudgetInput, year: number): Cents {
  const input = prepareBudgetInput(raw);
  const biz = input.incomes.some((i) => i.kind === 'business' && inBudget(input, i.owner));
  if (!biz) return 0;
  const yInput = { ...input, profile: { ...input.profile, taxYear: year } };
  const withBiz = computeTax(yInput, input.actuals);
  const without = computeTax({ ...yInput, incomes: input.incomes.filter((i) => i.kind !== 'business') }, input.actuals);
  const extra = withBiz.totalTax - without.totalTax + withBiz.gewerbe.gewSt;
  return Math.max(0, Math.round((extra * 100) / 12));
}

export function monthBudget(
  raw: BudgetInput, month: string,
  opts: { reserveMonthlyCents?: Cents; variableEstimateCents?: Cents } = {},
): MonthBudget {
  const input = prepareBudgetInput(raw);
  const { profile } = input;
  const y = ymYear(month);
  const { params: p } = getParams(y);
  const acts = actualsMap(input.actuals);
  const affected = new Set(input.scenarioAffected ?? []);
  const scTag = (id: string) => (affected.has(id) ? 'scenario' as const : undefined);

  // ---- Gelir (maaş sonraki ay yatıyorsa önceki ayın çalışması bu aya girer; vergi çalışılan aya)
  const incomeLines: BudgetLine[] = [];
  for (const inc of input.incomes) {
    if (!inBudget(input, inc.owner)) continue;
    const work = addMonths(month, -payLagOf(inc));
    const f = incomeInMonth(inc, work, profile, getParams(ymYear(work)).params, acts.get(actualKey(inc.id, work)));
    if (!f || f.netCents === 0) continue;
    incomeLines.push({ key: `inc:${inc.id}`, label: inc.label, cents: f.netCents, tag: f.actual ? 'actual' : scTag(inc.id),
      incomeId: inc.id, owner: inc.owner ?? 'self', workMonth: work !== month ? work : undefined });
  }
  const kg = kindergeldCents(input, month);
  if (kg > 0) incomeLines.push({ key: 'auto:kindergeld', label: 'Kindergeld', cents: kg, tag: 'auto' });

  // ---- Sabit giderler
  const fixedLines: BudgetLine[] = [];
  const owners: Owner[] = profile.partner && (profile.partner.sharedBudget ?? true) ? ['self', 'partner'] : ['self'];
  for (const o of owners) {
    const per = personOf(profile, o);
    if (per.insurance === 'student' && per.student.until && per.student.until.slice(0, 7) < month) continue;
    if (per.insuranceSince && month < per.insuranceSince) continue;
    const ins = ownInsuranceMonthlyCents(per, y, p);
    if (ins > 0) {
      fixedLines.push({ key: `auto:ins:${o}`, label: `ins:${per.insurance}`, cents: ins, tag: 'auto', owner: o });
    }
  }
  for (const e of input.recurring) {
    if (!inBudget(input, e.owner)) continue;
    const s = monthlyShare(e, month);
    if (s.cents > 0) fixedLines.push({ key: `rec:${e.id}`, label: e.label, cents: s.cents, recurringId: e.id, spread: s.spread,
      owner: e.owner ?? 'self', tag: scTag(e.id) });
  }

  // ---- Vergi rezervi (serbest iş)
  const reserveLines: BudgetLine[] = [];
  if (opts.reserveMonthlyCents && opts.reserveMonthlyCents > 0) {
    reserveLines.push({ key: 'auto:reserve', label: 'reserve', cents: opts.reserveMonthlyCents, tag: 'auto' });
  }

  // ---- Değişken harcamalar (Klarna çift sayımı yok)
  const inMonth = input.transactions.filter((x) => x.date.slice(0, 7) === month);
  const settlements = inMonth.filter((x) => x.isKlarnaSettlement).reduce((a, x) => a + x.amountCents, 0);
  const itemized = inMonth.filter((x) => x.source === 'klarna').reduce((a, x) => a + x.amountCents, 0);
  const unexplained = Math.max(0, settlements - itemized);
  const byCat = new Map<ExpenseCategory, Cents>();
  for (const x of inMonth) {
    if (x.isKlarnaSettlement || x.matchedRecurringId) continue;
    byCat.set(x.category, (byCat.get(x.category) ?? 0) + x.amountCents);
  }
  if (unexplained > 0) byCat.set('other', (byCat.get('other') ?? 0) + unexplained);
  let variable = [...byCat.values()].reduce((a, b) => a + b, 0);
  let variableEstimated = false;
  if (inMonth.length === 0 && opts.variableEstimateCents !== undefined) {
    variable = opts.variableEstimateCents;
    variableEstimated = true;
  }

  const sumOf = (l: BudgetLine[]) => l.reduce((a, x) => a + x.cents, 0);
  const income = sumOf(incomeLines);
  const fixed = sumOf(fixedLines);
  const reserve = sumOf(reserveLines);
  const saved = income - fixed - reserve - variable;
  return {
    month, incomeLines, income, fixedLines, fixed, reserveLines, reserve,
    variableByCategory: [...byCat.entries()].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents),
    variable, variableEstimated, klarna: { settlements, itemized, unexplained },
    saved, savingsRate: income > 0 ? saved / income : null,
  };
}

/** Son `n` ayın (harcama kaydı olan) ortalama değişken harcaması — gelecek ayların tahmini için. */
export function averageVariable(input: BudgetInput, beforeMonth: string, n = 3): Cents | undefined {
  const vals: Cents[] = [];
  for (let i = 1; i <= 12 && vals.length < n; i++) {
    const m = addMonths(beforeMonth, -i);
    if (!input.transactions.some((x) => x.date.slice(0, 7) === m)) continue;
    vals.push(monthBudget(input, m).variable);
  }
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : undefined;
}

/**
 * Ay aralığı: geçmiş/bu ay gerçek kayıtlarla, gelecek aylar ortalama değişken harcama tahminiyle.
 * Planla ekranı bunu senaryolu ve senaryosuz iki kez çağırıp karşılaştırır.
 */
export function budgetRange(raw: BudgetInput, from: string, count: number, todayYm: string): MonthBudget[] {
  const input = prepareBudgetInput(raw);
  const reserveByYear = new Map<number, Cents>();
  const reserve = (y: number) => {
    if (!reserveByYear.has(y)) reserveByYear.set(y, businessReserveMonthly(input, y));
    return reserveByYear.get(y) as Cents;
  };
  const avg = averageVariable(input, addMonths(todayYm, 1));
  const out: MonthBudget[] = [];
  for (let i = 0; i < count; i++) {
    const m = addMonths(from, i);
    out.push(monthBudget(input, m, {
      reserveMonthlyCents: reserve(ymYear(m)),
      variableEstimateCents: m > todayYm ? avg : undefined,
    }));
  }
  return out;
}

export const yearBudget = (input: BudgetInput, year: number, todayYm: string) =>
  budgetRange(input, monthsOfYear(year)[0], 12, todayYm);
