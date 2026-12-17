import { withholdingYearly } from './lohnsteuer';
import type { Cents } from './money';
import type { TaxParams } from './params';
import { ownInsuranceMonthlyCents, personOf, taxClassAt, type Person } from './person';
import { employeeSocialMonthly, midijobEmployeeBase } from './social';
import type { IncomeEntry, IncomeKind, IncomeSource, KnownDeductions, Owner, Profile, TaxClass } from './types';

/** Aylık euro cinsinden brüt → net ayrıştırması (çalışan perspektifi). */
export interface NetEstimate {
  gross: number;
  kv: number; pv: number; rv: number; av: number;
  social: number;
  tax: number; // Lohnsteuer + Soli + KiSt (ya da kâr payında Kapitalertragsteuer)
  net: number;
  taxClass?: TaxClass;
}

/** UG kâr payında şirketin kestiği Kapitalertragsteuer + Soli (kilise hariç). */
const DIVIDEND_WITHHOLDING = 0.25 * 1.055;
const r2 = (x: number) => Math.round(x * 100) / 100;

export interface IncomeCtx {
  person: Person;
  taxClass: TaxClass;
  year: number;
  p: TaxParams;
  known?: KnownDeductions;
  ugInsured?: boolean;
  minijobRvExempt?: boolean;
}

/** Profil + gelir + ay → hesap bağlamı (kişi, o ayki Steuerklasse). */
export function ctxFor(profile: Profile, p: TaxParams, ym: string, inc?: Partial<IncomeSource>): IncomeCtx {
  const owner: Owner = inc?.owner ?? 'self';
  return {
    person: personOf(profile, owner),
    taxClass: taxClassAt(profile, owner, ym, inc?.secondaryJob),
    year: Number(ym.slice(0, 4)), p,
    known: inc?.deductions, ugInsured: inc?.ugSalarySocialInsured, minijobRvExempt: inc?.minijobRvExempt,
  };
}

const floorCent = (x: number) => Math.floor(x * 100 + 1e-6) / 100;

/**
 * Yıllık Vorsorgepauschale (§39b Abs. 2 S. 5 Nr. 3 EStG): paylar tam brütten (Arbeitslohn) hesaplanır; Midijob'un
 * indirgenmiş tabanından değil. Öğrenci sigortası işverene bildirilmez, bu yüzden yalnız RV payı düşer (gerçek
 * Werkstudent bordrosuyla doğrulandı); ödenen prim beyannamede sayılır. AV, KV+PV ile birlikte en çok 1.900 €.
 */
function vorsorgepauschale(g: number, s: { kv: number; pv: number; rv: number; av: number }, c: IncomeCtx): number {
  const { bbgRvMonthly, bbgKvMonthly } = c.p.social;
  const base = midijobEmployeeBase(g, c.p);
  const up = (bbg: number) => (base > 0 ? Math.min(g, bbg) / Math.min(base, bbg) : 1);
  const rv = s.rv > 0 ? Math.min(g, bbgRvMonthly) * (c.p.social.rv / 2) : 0;
  const own = s.kv + s.pv > 0 || c.person.insurance === 'student' ? 0 : ownInsuranceMonthlyCents(c.person, c.year, c.p) / 100;
  // Kesinti hesabında genel (%14,6) değil indirimli KV oranı (%14,0, §243 SGB V) geçerli; Zusatzbeitrag aynen.
  const zus = (c.person.insurance === 'gkv' ? c.person.zusatzPct : c.p.social.avgZusatzPct) / 100;
  const reduced = (c.p.social.kvReduced + zus) / (c.p.social.kvGeneral + zus);
  const kvPv = ((s.kv * reduced + s.pv) * up(bbgKvMonthly) + own) * 12;
  const av = Math.min(s.av * up(bbgRvMonthly) * 12, Math.max(0, c.p.vorsorgeAvCapYearly - kvPv));
  return rv * 12 + kvPv + (c.taxClass === 6 ? 0 : av);
}

/** Bir aylık brüt için sosyal sigorta + kesilen vergi tahmini; bilinen kesintiler tahminin yerini alır. */
export function estimateNetMonthly(grossMonthly: number, kind: IncomeKind, c: IncomeCtx): NetEstimate {
  const empty = { kv: 0, pv: 0, rv: 0, av: 0, social: 0, tax: 0 };
  const g = grossMonthly;
  if (kind === 'ug_dividend') {
    const tax = g * DIVIDEND_WITHHOLDING;
    return { gross: g, ...empty, tax: r2(tax), net: r2(g - tax) };
  }
  if (kind === 'business' || kind === 'benefit' || kind === 'other') return { gross: g, ...empty, net: g };

  const socKind: IncomeKind = kind === 'ug_salary' ? (c.ugInsured ? 'employment' : 'business') : kind;
  const est = employeeSocialMonthly(g, socKind, c.person, c.p, { year: c.year, minijobRvExempt: c.minijobRvExempt });
  let { kv, pv, rv, av } = est;
  const k = c.known;
  if (k?.kvPvMonthlyCents !== undefined) {
    const base = kv + pv; const v = k.kvPvMonthlyCents / 100;
    kv = base > 0 ? (v * kv) / base : v; pv = base > 0 ? (v * pv) / base : 0;
  }
  if (k?.rvAvMonthlyCents !== undefined) {
    const base = rv + av; const v = k.rvAvMonthlyCents / 100;
    rv = base > 0 ? (v * rv) / base : v; av = base > 0 ? (v * av) / base : 0;
  }
  const social = kv + pv + rv + av;

  let tax: number;
  if (kind === 'minijob') tax = 0; // pauschal: işveren öder
  else if (k?.taxMonthlyCents !== undefined) tax = k.taxMonthlyCents / 100;
  else {
    const w = withholdingYearly(g * 12, vorsorgepauschale(g, { kv, pv, rv, av }, c), c.taxClass, c.person, c.p);
    tax = floorCent(w.lst / 12) + floorCent(w.soli / 12) + floorCent(w.kist / 12); // bordro kuruşu aşağı yuvarlar
  }
  return {
    gross: g, kv: r2(kv), pv: r2(pv), rv: r2(rv), av: r2(av), social: r2(social), tax: r2(tax),
    net: r2(g - social - tax), taxClass: kind === 'minijob' ? undefined : c.taxClass,
  };
}

/** Net (aylık €) → brüt (aylık €), ikili arama. */
export function grossForNet(netMonthly: number, kind: IncomeKind, c: IncomeCtx): number {
  if (netMonthly <= 0) return 0;
  let lo = netMonthly;
  let hi = Math.max(netMonthly * 3, netMonthly + 1000);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (estimateNetMonthly(mid, kind, c).net < netMonthly) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export interface ResolvedIncome {
  grossMonthlyCents: Cents;
  grossYearlyCents: Cents;
  netMonthlyCents: Cents;
  socialMonthlyCents: Cents;
  taxMonthlyCents: Cents;
  breakdown: NetEstimate;
}

const WEEKS_PER_MONTH = 52 / 12;

/** Girilen tutarı (brüt/net × aylık/yıllık) aylık brüt/net'e çözer. */
export function resolveIncome(kind: IncomeKind, c: IncomeCtx, entry: IncomeEntry): ResolvedIncome {
  const monthly = entry.period === 'monthly' ? entry.amountCents / 100 : entry.amountCents / 1200;
  const gross = entry.basis === 'gross' ? monthly : grossForNet(monthly, kind, c);
  const e = estimateNetMonthly(gross, kind, c);
  const cents = (x: number): Cents => Math.round(x * 100);
  return {
    grossMonthlyCents: cents(gross), grossYearlyCents: cents(gross * 12), netMonthlyCents: cents(e.net),
    socialMonthlyCents: cents(e.social), taxMonthlyCents: cents(e.tax), breakdown: e,
  };
}

/** Saatlik ücret × haftalık saat → aylık brüt (cent). */
export const hourlyToMonthlyCents = (rateCents: Cents, weeklyHours: number): Cents =>
  Math.round(rateCents * weeklyHours * WEEKS_PER_MONTH);

/**
 * Net↔brüt çözümünde kullanılan referans ay: bugün (kullanıcı bordrosundaki neti bugünün
 * Steuerklasse'si ile görür), gelirin başlangıç/bitiş aralığına ve vergi yılına sıkıştırılmış.
 */
export function referenceMonth(inc: Partial<IncomeSource>, taxYear: number, todayYm?: string): string {
  let ym = todayYm ?? `${taxYear}-12`;
  if (ym.slice(0, 4) !== String(taxYear)) ym = ym < `${taxYear}-01` ? `${taxYear}-01` : `${taxYear}-12`;
  const s = inc.startDate?.slice(0, 7);
  const e = inc.endDate?.slice(0, 7);
  if (s && ym < s) ym = s;
  if (e && ym > e) ym = e;
  return ym;
}

/** Girişi (entry/saatlik) olan bir geliri güncel profile göre yeniden çözer: brüt, net alanları tazelenir. */
export function withResolved(inc: IncomeSource, profile: Profile, p: TaxParams, todayYm?: string): IncomeSource {
  if (inc.kind === 'business') return inc;
  const ref = referenceMonth(inc, profile.taxYear, todayYm);
  const c = ctxFor(profile, p, ref, inc);
  let entry = inc.entry;
  if (inc.hourlyRateCents !== undefined && inc.weeklyHours) {
    entry = { basis: 'gross', period: 'monthly', amountCents: hourlyToMonthlyCents(inc.hourlyRateCents, inc.weeklyHours) };
  }
  if (!entry) return inc;
  const r = resolveIncome(inc.kind, c, entry);
  if (inc.kind === 'ug_dividend') return { ...inc, grossYearlyCents: r.grossYearlyCents, grossMonthlyCents: undefined, netMonthlyCents: undefined };
  return { ...inc, grossMonthlyCents: r.grossMonthlyCents, grossYearlyCents: undefined, netMonthlyCents: r.netMonthlyCents, resolvedAt: ref };
}
