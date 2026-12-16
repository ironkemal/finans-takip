import type { Cents } from './money';
import type { TaxParams } from './params';
import { employeeSocial } from './social';
import { churchTax, soli } from './surcharges';
import { incomeTax } from './tariff';
import type { IncomeEntry, IncomeKind, IncomeSource, KnownDeductions, Profile } from './types';

/** Yıllık euro cinsinden brüt → net ayrıştırması (çalışan perspektifi). */
export interface NetEstimate {
  gross: number;
  kv: number; pv: number; rv: number; av: number;
  social: number;
  tax: number; // Lohnsteuer + Soli + KiSt (hepsi dahil)
  net: number;
}

/** UG kâr payında şirketin kestiği Kapitalertragsteuer + Soli (kilise hariç). */
const DIVIDEND_WITHHOLDING = 0.25 * 1.055;

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Kullanıcının bildiği (aylık cent) kesintiler → yıllık euro; 12 ay varsayılır. */
export const knownYearly = (k: KnownDeductions | undefined) => ({
  kvPv: k?.kvPvMonthlyCents === undefined ? undefined : (k.kvPvMonthlyCents * 12) / 100,
  rvAv: k?.rvAvMonthlyCents === undefined ? undefined : (k.rvAvMonthlyCents * 12) / 100,
  tax: k?.taxMonthlyCents === undefined ? undefined : (k.taxMonthlyCents * 12) / 100,
});

/** Brüt (yıllık €) için sosyal sigorta + vergi tahmini; bilinen kesintiler tahminin yerini alır. */
export function estimateNet(
  grossYearly: number, kind: IncomeKind, profile: Profile, p: TaxParams, known?: KnownDeductions,
): NetEstimate {
  const empty = { kv: 0, pv: 0, rv: 0, av: 0, social: 0, tax: 0 };
  if (kind === 'minijob') return { gross: grossYearly, ...empty, net: grossYearly };
  if (kind === 'ug_dividend') {
    const tax = grossYearly * DIVIDEND_WITHHOLDING;
    return { gross: grossYearly, ...empty, tax: r2(tax), net: r2(grossYearly - tax) };
  }
  if (kind === 'business') return { gross: grossYearly, ...empty, net: grossYearly };

  const socKind = kind === 'ug_salary' ? 'business' : kind; // UG: sigortalı değilse 0; sigortalıysa çağıran 'employment' verir
  const est = employeeSocial(grossYearly, socKind, profile, p);
  const ky = knownYearly(known);
  let { kv, pv, rv, av } = est;
  if (ky.kvPv !== undefined) {
    const base = kv + pv;
    kv = base > 0 ? (ky.kvPv * kv) / base : ky.kvPv;
    pv = base > 0 ? (ky.kvPv * pv) / base : 0;
  }
  if (ky.rvAv !== undefined) {
    const base = rv + av;
    rv = base > 0 ? (ky.rvAv * rv) / base : ky.rvAv;
    av = base > 0 ? (ky.rvAv * av) / base : 0;
  }
  const social = kv + pv + rv + av;

  let tax: number;
  if (ky.tax !== undefined) tax = ky.tax;
  else {
    const vorsorge = rv + kv * 0.96 + pv;
    const lst = incomeTax(Math.max(0, grossYearly - p.werbungskostenPauschale - p.sonderausgabenPauschale - vorsorge), p, false);
    tax = lst + soli(lst, p, false) + (profile.churchMember ? churchTax(lst, profile.state, p) : 0);
  }
  return { gross: grossYearly, kv: r2(kv), pv: r2(pv), rv: r2(rv), av: r2(av), social: r2(social), tax: r2(tax), net: r2(grossYearly - social - tax) };
}

export interface ResolvedIncome {
  grossMonthlyCents: Cents;
  grossYearlyCents: Cents;
  netMonthlyCents: Cents;
  socialMonthlyCents: Cents;
  taxMonthlyCents: Cents;
}

/**
 * Girilen tutarı (brüt/net × aylık/yıllık) çözer. Net verildiyse brüt, ikili aramayla bulunur.
 * Yıllık varsayım: 12 tam ay.
 */
export function resolveIncome(
  kind: IncomeKind, profile: Profile, p: TaxParams, entry: IncomeEntry, known?: KnownDeductions, ugInsured = false,
): ResolvedIncome {
  const yearly = entry.period === 'monthly' ? (entry.amountCents * 12) / 100 : entry.amountCents / 100;
  // UG maaşı: sigortalıysa normal çalışan gibi; değilse sosyal sigorta yok (estimateNet 'ug_salary' → 0).
  const estKind: IncomeKind = kind === 'ug_salary' && ugInsured ? 'employment' : kind;
  const estFor = (g: number) => estimateNet(g, estKind, profile, p, known);

  let gross: number;
  if (entry.basis === 'gross') gross = yearly;
  else {
    let lo = yearly;
    let hi = Math.max(yearly * 3, yearly + 1000);
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (estFor(mid).net < yearly) lo = mid; else hi = mid;
    }
    gross = (lo + hi) / 2;
  }
  const e = estFor(gross);
  const mc = (x: number): Cents => Math.round((x * 100) / 12);
  return {
    grossMonthlyCents: mc(gross),
    grossYearlyCents: Math.round(gross * 100),
    netMonthlyCents: mc(e.net),
    socialMonthlyCents: mc(e.social),
    taxMonthlyCents: mc(e.tax),
  };
}

/** Girişi (entry) olan bir geliri güncel profile göre yeniden çözer: brüt, net alanları tazelenir. */
export function withResolved(inc: IncomeSource, profile: Profile, p: TaxParams): IncomeSource {
  if (!inc.entry || inc.kind === 'business') return inc;
  const r = resolveIncome(inc.kind, profile, p, inc.entry, inc.deductions, inc.ugSalarySocialInsured);
  if (inc.kind === 'ug_dividend') return { ...inc, grossYearlyCents: r.grossYearlyCents };
  return { ...inc, grossMonthlyCents: r.grossMonthlyCents, netMonthlyCents: r.netMonthlyCents };
}
