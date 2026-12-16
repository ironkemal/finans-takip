import { effectiveIncome, monthFraction } from './changes';
import { activeInMonth } from './months';
import type { Cents } from './money';
import { ctxFor, estimateNetMonthly, grossForNet, hourlyToMonthlyCents, type NetEstimate } from './netGross';
import type { TaxParams } from './params';
import type { IncomeSource, MonthActual, Profile } from './types';

/** Gelirin "normal" aylık brütü (cent): saatlik → aylık, yıllık → /12, serbest iş → ciro/12. */
export function baseGrossMonthlyCents(inc: IncomeSource): Cents {
  if (inc.hourlyRateCents !== undefined && inc.weeklyHours) return hourlyToMonthlyCents(inc.hourlyRateCents, inc.weeklyHours);
  if (inc.kind === 'business' && inc.business) return Math.round(inc.business.expectedRevenueYearlyCents / 12);
  if (inc.grossMonthlyCents !== undefined) return inc.grossMonthlyCents;
  if (inc.grossYearlyCents !== undefined) return Math.round(inc.grossYearlyCents / 12);
  if (inc.entry) return inc.entry.period === 'monthly' ? inc.entry.amountCents : Math.round(inc.entry.amountCents / 12);
  return 0;
}

export interface IncomeMonth {
  gross: number; // €
  est: NetEstimate;
  netCents: Cents;
  actual: boolean;
}

/**
 * Bir gelirin belirli bir aydaki rakamları. Aylık gerçek net girildiyse (maaş saatle değişti)
 * o aydaki brüt ondan geri çözülür; yoksa normal brütten, o ayın Steuerklasse'si ile net hesaplanır
 * (ör. evlilikten sonra IV/III'e geçiş neti değiştirir).
 */
export function incomeInMonth(
  raw: IncomeSource, ym: string, profile: Profile, p: TaxParams, actual?: MonthActual,
): IncomeMonth | null {
  if (!activeInMonth(raw.startDate, raw.endDate, ym)) return null;
  const inc = effectiveIncome(raw, ym);
  const c = ctxFor(profile, p, ym, inc);
  let gross: number;
  if (actual) gross = grossForNet(actual.netCents / 100, inc.kind, c);
  else gross = baseGrossMonthlyCents(inc) / 100;
  const est = estimateNetMonthly(gross, inc.kind, c);
  let netCents = actual ? actual.netCents : Math.round(est.net * 100);
  // Net girilmiş gelir: kullanıcının bordrodaki neti esas; yalnız Steuerklasse değişiminden doğan fark eklenir.
  if (!actual && inc.entry?.basis === 'net' && inc.hourlyRateCents === undefined && inc.kind !== 'business') {
    const entered = inc.entry.period === 'monthly' ? inc.entry.amountCents : Math.round(inc.entry.amountCents / 12);
    const refYm = inc.resolvedAt ?? ym;
    const atRef = refYm === ym ? est : estimateNetMonthly(gross, inc.kind, ctxFor(profile, p, refYm, inc));
    netCents = entered + Math.round((est.net - atRef.net) * 100);
  }
  // Ay ortasında başlama/bitiş: tam ay gibi hesaplanıp gün oranında (Tagestabelle'ye yakın).
  const f = actual ? 1 : monthFraction(raw, ym);
  if (f < 1) {
    const s = (x: number) => Math.round(x * f * 100) / 100;
    return {
      gross: s(gross), netCents: Math.round(netCents * f), actual: false,
      est: { ...est, gross: s(est.gross), kv: s(est.kv), pv: s(est.pv), rv: s(est.rv), av: s(est.av), social: s(est.social), tax: s(est.tax), net: s(est.net) },
    };
  }
  return { gross, est, netCents, actual: !!actual };
}

export const actualKey = (incomeId: string, ym: string) => `${ym}:${incomeId}`;
export function actualsMap(list: MonthActual[]): Map<string, MonthActual> {
  return new Map(list.map((a) => [actualKey(a.incomeId, a.month), a]));
}
