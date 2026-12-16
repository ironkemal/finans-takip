import type { Bundesland } from './types';
import type { TaxParams } from './params';

/** Solidaritätszuschlag: Freigrenze + Milderungszone. Splitting'de Freigrenze ×2. */
export function soli(est: number, p: TaxParams, splitting: boolean): number {
  const fg = p.soli.freigrenzeSingle * (splitting ? 2 : 1);
  if (est <= fg) return 0;
  return Math.floor(Math.min(p.soli.rate * est, p.soli.milderung * (est - fg)));
}

/** Kirchensteuer: BY ve BW %8, diğer eyaletler %9 (Faz 1: Kinderfreibetrag etkisi yok). */
export function churchTax(est: number, state: Bundesland, p: TaxParams): number {
  const rate = state === 'BY' ? p.churchRate.BY : state === 'BW' ? p.churchRate.BW : p.churchRate.default;
  return Math.floor(est * rate);
}
