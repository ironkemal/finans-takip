import type { TaxParams } from './params';

/** Gewerbesteuer + §35 EStG Anrechnung. Messbetrag tam euroya aşağı yuvarlanır (§14 GewStG). */
export function tradeTax(profitEuro: number, hebesatzPct: number, p: TaxParams) {
  const g = p.gewSt;
  const base = Math.floor((profitEuro - g.freibetrag) / 100) * 100;
  if (base <= 0) return { gewSt: 0, messbetrag: 0, anrechnung: 0 };
  const messbetrag = Math.floor(base * g.messzahl);
  const gewSt = Math.floor((messbetrag * hebesatzPct) / 100);
  const anrechnung = Math.min(Math.floor(g.anrechnungFaktor * messbetrag), gewSt);
  return { gewSt, messbetrag, anrechnung };
}
