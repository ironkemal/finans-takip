import type { IncomeKind, Profile } from './types';
import type { TaxParams } from './params';

export interface SocialResult { kv: number; pv: number; rv: number; av: number; total: number }

const r2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Çalışan payı sosyal sigorta (yıllık, euro). Faz 1 basitleştirmeleri:
 * PKV'de KV/PV hesaplanmaz; PV çocuk indirimi ve Sachsen farkı yok sayılır.
 */
export function employeeSocial(
  grossYearlyEuro: number,
  kind: IncomeKind,
  profile: Profile,
  p: TaxParams,
): SocialResult {
  const zero = { kv: 0, pv: 0, rv: 0, av: 0, total: 0 };
  if (kind === 'minijob' || kind === 'business' || kind === 'ug_dividend') return zero;
  const s = p.social;
  const rvBase = Math.min(grossYearlyEuro, s.bbgRvMonthly * 12);
  const rv = rvBase * (s.rv / 2);
  if (kind === 'werkstudent') return { ...zero, rv: r2(rv), total: r2(rv) };
  const kvBase = Math.min(grossYearlyEuro, s.bbgKvMonthly * 12);
  const age = profile.taxYear - profile.birthYear;
  const childless = profile.children.length === 0 && age > 23;
  const gkv = profile.healthInsurance === 'gkv';
  const kv = gkv ? kvBase * ((s.kvGeneral + profile.zusatzbeitragPct / 100) / 2) : 0;
  const pv = gkv ? kvBase * (s.pv / 2 + (childless ? s.pvChildlessExtra : 0)) : 0;
  const av = rvBase * (s.av / 2);
  return { kv: r2(kv), pv: r2(pv), rv: r2(rv), av: r2(av), total: r2(kv + pv + rv + av) };
}
