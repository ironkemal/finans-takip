import type { TaxParams } from './params';
import { ageIn, type Person } from './person';
import type { IncomeKind } from './types';

export interface SocialResult { kv: number; pv: number; rv: number; av: number; total: number }

const r2 = (x: number) => Math.round(x * 100) / 100;
const ZERO: SocialResult = { kv: 0, pv: 0, rv: 0, av: 0, total: 0 };

/**
 * Übergangsbereich (Midijob, §20 Abs. 2a SGB IV): çalışan payının hesaplandığı indirgenmiş taban.
 * BE_AN = üst / (üst − alt) × (AE − alt). 2026: 1,4316392269 × AE − 863,2784538 (alt 603, üst 2.000).
 * Aralık dışında brüt aynen döner.
 */
export function midijobEmployeeBase(grossMonthly: number, p: TaxParams): number {
  const lo = p.social.minijobLimitMonthly;
  const hi = p.social.midijobUpperMonthly;
  if (grossMonthly <= lo || grossMonthly > hi) return grossMonthly;
  return Math.max(0, (hi / (hi - lo)) * (grossMonthly - lo));
}

export interface SocialOpts { minijobRvExempt?: boolean; year: number }

/**
 * Bir aylık brüt için çalışan payı sosyal sigorta (euro, aylık).
 * - Werkstudent: yalnız RV (Midijob aralığında indirgenmiş taban). KV/PV/AV yok — öğrenci sigortası ayrı, sabit.
 * - Minijob: RV %3,6 (muafiyet seçilmediyse), başka kesinti yok.
 * - Çalışan / sigortalı UG GF: tüm kollar; 603,01–2.000 € arası indirgenmiş taban; BBG sınırı.
 *   PKV'de KV/PV maaştan kesilmez (prim kişi tarafından ödenir).
 * - Serbest iş, kâr payı, Lohnersatz, diğer: 0.
 */
export function employeeSocialMonthly(
  grossMonthly: number, kind: IncomeKind, person: Person, p: TaxParams, opts: SocialOpts,
): SocialResult {
  if (grossMonthly <= 0) return ZERO;
  const s = p.social;
  if (kind === 'minijob') {
    const rv = opts.minijobRvExempt ? 0 : grossMonthly * s.minijobRvEmployee;
    return { ...ZERO, rv: r2(rv), total: r2(rv) };
  }
  if (kind !== 'employment' && kind !== 'werkstudent' && kind !== 'ug_salary') return ZERO;

  const base = midijobEmployeeBase(grossMonthly, p);
  const rvBase = Math.min(base, s.bbgRvMonthly);
  const rv = rvBase * (s.rv / 2);
  if (kind === 'werkstudent') return { ...ZERO, rv: r2(rv), total: r2(rv) };

  const kvBase = Math.min(base, s.bbgKvMonthly);
  const childlessExtra = person.childless && ageIn(person, opts.year) >= 23 ? s.pvChildlessExtra : 0;
  const pkv = person.insurance === 'pkv';
  const zusatz = (person.insurance === 'gkv' ? person.zusatzPct : s.avgZusatzPct) / 100;
  const kv = pkv ? 0 : kvBase * ((s.kvGeneral + zusatz) / 2);
  const pv = pkv ? 0 : kvBase * (s.pv / 2 + childlessExtra);
  const av = rvBase * (s.av / 2);
  return { kv: r2(kv), pv: r2(pv), rv: r2(rv), av: r2(av), total: r2(kv + pv + rv + av) };
}

/** Yıllık kolaylık: 12 eşit ay varsayımıyla. */
export function employeeSocial(
  grossYearly: number, kind: IncomeKind, person: Person, p: TaxParams, opts: SocialOpts,
): SocialResult {
  const m = employeeSocialMonthly(grossYearly / 12, kind, person, p, opts);
  return { kv: r2(m.kv * 12), pv: r2(m.pv * 12), rv: r2(m.rv * 12), av: r2(m.av * 12), total: r2(m.total * 12) };
}
