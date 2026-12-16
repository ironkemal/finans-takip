import type { TaxParams } from './params';

function tarif(xIn: number, p: TaxParams): number {
  const t = p.tariff;
  const x = Math.floor(xIn);
  let s: number;
  if (x <= t.gfb) s = 0;
  else if (x <= t.z2) {
    const y = (x - t.gfb) / 10000;
    s = (t.a2 * y + t.b2) * y;
  } else if (x <= t.z3) {
    const z = (x - t.z2) / 10000;
    s = (t.a3 * z + t.b3) * z + t.c3;
  } else if (x <= t.z4) s = t.m4 * x - t.c4;
  else s = t.m5 * x - t.c5;
  return Math.floor(s);
}

/** §32a EStG: zvE (tam euro) → Einkommensteuer (tam euro). Splitting: 2 × Tarif(zvE/2). */
export function incomeTax(zvE: number, p: TaxParams, splitting: boolean): number {
  if (zvE <= 0) return 0;
  return splitting ? 2 * tarif(zvE / 2, p) : tarif(zvE, p);
}

/** Marjinal oran: (ESt(x+100) − ESt(x)) / 100 */
export const marginalRate = (zvE: number, p: TaxParams, splitting: boolean): number =>
  (incomeTax(zvE + 100, p, splitting) - incomeTax(zvE, p, splitting)) / 100;
