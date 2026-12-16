import type { Cents } from './money';
import { addMonths } from './months';
import { ctxFor, resolveIncome, withResolved } from './netGross';
import { getParams, type TaxParams } from './params';
import type { IncomeChange, IncomeEntry, IncomeKind, IncomeSource, Profile, RecurringExpense } from './types';

/**
 * Zaman içinde değişen tutarlar (zam, saat değişimi, fiyat artışı), maaşın yattığı ay
 * ve ay ortasında başlayan/biten işlerde kısmi ay.
 * Kaynaklar: docs/specs/2026-12-16-arastirma-notlari.md §10.
 */

const EMPLOYEE_KINDS: IncomeKind[] = ['employment', 'werkstudent', 'minijob', 'ug_salary'];

/** Maaş hangi ay hesaba geçer: çalışılan aydan kaç ay sonra (çalışan gelirlerinde varsayılan 1). */
export function payLagOf(inc: Pick<IncomeSource, 'payLag' | 'kind'>): 0 | 1 {
  if (inc.payLag !== undefined) return inc.payLag;
  return EMPLOYEE_KINDS.includes(inc.kind) ? 1 : 0;
}

export const isEmployeeKind = (k: IncomeKind) => EMPLOYEE_KINDS.includes(k);

const monthlyOf = (e: IncomeEntry): Cents => (e.period === 'monthly' ? e.amountCents : Math.round(e.amountCents / 12));
const daysIn = (ym: string) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
export const lastDayOf = (ym: string) => `${ym}-${String(daysIn(ym)).padStart(2, '0')}`;

/** Değişiklik listesine ekler (aynı aydaki eskisini değiştirir), aya göre sıralı döner. */
export function insertChange<T extends { from: string }>(list: T[] | undefined, ch: T): T[] {
  return [...(list ?? []).filter((x) => x.from !== ch.from), ch].sort((a, b) => a.from.localeCompare(b.from));
}

export function latest<T extends { from: string }>(list: T[] | undefined, ym: string): T | undefined {
  let out: T | undefined;
  for (const c of list ?? []) if (c.from <= ym && (!out || c.from >= out.from)) out = c;
  return out;
}

/** Gelirin o aydaki hâli: o aya kadarki değişiklikler sırayla (birikimli) uygulanmış. */
export function effectiveIncome(inc: IncomeSource, ym: string): IncomeSource {
  const list = (inc.changes ?? []).filter((c) => c.from <= ym).sort((a, b) => a.from.localeCompare(b.from));
  if (list.length === 0) return inc;
  // Tutar değişince bordrodan girilmiş kesintiler artık geçerli değil → tahmin edilir.
  let out: IncomeSource = { ...inc, deductions: undefined };
  for (const ch of list) out = applyChange(out, ch);
  return out;
}

function applyChange(cur: IncomeSource, ch: IncomeChange): IncomeSource {
  let out = cur;
  if (ch.hourlyRateCents !== undefined || (ch.weeklyHours !== undefined && cur.hourlyRateCents !== undefined)) {
    out = { ...out, hourlyRateCents: ch.hourlyRateCents ?? cur.hourlyRateCents, weeklyHours: ch.weeklyHours ?? cur.weeklyHours,
      entry: undefined, grossMonthlyCents: undefined, grossYearlyCents: undefined };
  } else if (ch.weeklyHours !== undefined) {
    out = { ...out, weeklyHours: ch.weeklyHours };
  }
  if (ch.entry) {
    const m = monthlyOf(ch.entry);
    if (cur.kind === 'business' && cur.business) {
      out = { ...out, business: { ...cur.business, expectedRevenueYearlyCents: m * 12 } };
    } else if (cur.kind === 'ug_dividend') {
      out = { ...out, entry: ch.entry, grossYearlyCents: m * 12, grossMonthlyCents: undefined };
    } else {
      out = {
        ...out, entry: ch.entry, hourlyRateCents: undefined, grossYearlyCents: undefined, netMonthlyCents: undefined,
        grossMonthlyCents: ch.grossMonthlyCents ?? (ch.entry.basis === 'gross' ? m : undefined), resolvedAt: ch.from,
      };
    }
  }
  return out;
}

/** Değişikliğin net girişini `from` ayının koşullarıyla (Steuerklasse, yıl parametreleri) brüte çözer. */
export function resolveChange(inc: IncomeSource, ch: IncomeChange, profile: Profile): IncomeChange {
  if (!ch.entry || inc.kind === 'business' || inc.kind === 'ug_dividend') return { ...ch, grossMonthlyCents: undefined };
  const { params } = getParams(Number(ch.from.slice(0, 4)));
  const cur = effectiveIncome(inc, ch.from);
  const r = resolveIncome(inc.kind, ctxFor(profile, params, ch.from, { ...cur, deductions: undefined }), ch.entry);
  return { ...ch, grossMonthlyCents: r.grossMonthlyCents };
}

/** withResolved + değişikliklerin de çözülmesi. Gelir kaydedilirken ve profil değişince kullanılır. */
export function resolveIncomeFull(inc: IncomeSource, profile: Profile, p: TaxParams, todayYm?: string): IncomeSource {
  const base = inc.entry || inc.hourlyRateCents !== undefined ? withResolved(inc, profile, p, todayYm) : inc;
  if (!base.changes?.length) return base;
  return { ...base, changes: base.changes.map((c) => resolveChange(base, c, profile)) };
}

/** Gelirin o aydaki değerini bir değişiklik olarak döndürür (senaryo bitince eski tutara dönmek için). */
export function snapshotChange(inc: IncomeSource, ym: string, baseGrossCents: Cents): IncomeChange {
  const e = effectiveIncome(inc, ym);
  if (e.hourlyRateCents !== undefined) return { from: ym, hourlyRateCents: e.hourlyRateCents, weeklyHours: e.weeklyHours };
  if (e.kind === 'business' && e.business) {
    return { from: ym, entry: { basis: 'gross', period: 'yearly', amountCents: e.business.expectedRevenueYearlyCents } };
  }
  if (e.entry) return { from: ym, entry: e.entry, grossMonthlyCents: e.grossMonthlyCents };
  return { from: ym, entry: { basis: 'gross', period: 'monthly', amountCents: baseGrossCents }, grossMonthlyCents: baseGrossCents };
}

/**
 * Ay ortasında başlayan/biten işte o ayın payı (takvim günü yöntemi: çalışılan gün / ayın günü).
 * Maaş, sigorta tavanları ve Lohnsteuer (Tagestabelle) kısmi ayda gün oranında hesaplanır.
 * Yalnız çalışan gelirleri ve yardımlar; serbest iş/kâr payı/diğer tam ay sayılır.
 */
export function monthFraction(inc: IncomeSource, ym: string): number {
  if (!EMPLOYEE_KINDS.includes(inc.kind) && inc.kind !== 'benefit') return 1;
  const days = daysIn(ym);
  let from = 1, to = days;
  if (inc.startDate && inc.startDate.slice(0, 7) === ym && inc.startDate.length >= 10) from = Number(inc.startDate.slice(8, 10));
  if (inc.endDate && inc.endDate.slice(0, 7) === ym && inc.endDate.length >= 10) to = Number(inc.endDate.slice(8, 10));
  if (from <= 1 && to >= days) return 1;
  return Math.max(0, Math.min(1, (to - from + 1) / days));
}

/** Giderin o aydaki tutarı (son fiyat değişikliği). */
export function expenseAmountAt(e: RecurringExpense, ym: string): Cents {
  return latest(e.changes, ym)?.amountCents ?? e.amountCents;
}

/** Bir sonraki ay (YYYY-MM) — kısa yardımcı. */
export const nextMonth = (ym: string) => addMonths(ym, 1);
