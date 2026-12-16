import type { TaxParams } from './params';
import type { Person } from './person';
import { churchTax, soli } from './surcharges';
import { incomeTax } from './tariff';
import type { TaxClass } from './types';

export interface Withholding { lst: number; soli: number; kist: number; total: number }

/**
 * Steuerklasse V/VI (§39b Abs. 2 S. 7 EStG, sadeleştirilmiş): 2 × (ESt(1,25x) − ESt(0,75x)),
 * en az %14. Üst kademelerdeki %42/%45 düzeltmeleri yok sayılır (yaklaşık).
 */
function tariffV(x: number, p: TaxParams): number {
  if (x <= 0) return 0;
  return Math.max(Math.floor(2 * (incomeTax(1.25 * x, p, false) - incomeTax(0.75 * x, p, false))), Math.floor(0.14 * x));
}

/**
 * Yıllık maaş varsayımıyla Lohnsteuer + Soli + KiSt (aylık kesinti = bu / 12).
 * Aylık kesinti ayın brütü 12 ay sürecekmiş gibi hesaplanır; yılın bir kısmında çalışanda
 * bu yüzden fazla kesilir → beyannamede iade.
 * vorsorge: Vorsorgepauschale yerine kullanılan yıllık RV + KV + PV (çalışan payı ya da kendi primi).
 */
export function withholdingYearly(
  grossYearly: number, vorsorge: number, cls: TaxClass, person: Person, p: TaxParams,
): Withholding {
  const wk = cls === 6 ? 0 : p.werbungskostenPauschale;
  const sa = cls === 6 ? 0 : p.sonderausgabenPauschale;
  const entl = cls === 2 ? p.entlastungAlleinerziehende : 0;
  const x = Math.max(0, Math.floor(grossYearly - wk - sa - vorsorge - entl));
  const lst = cls === 5 || cls === 6 ? tariffV(x, p) : incomeTax(x, p, cls === 3);
  const so = soli(lst, p, cls === 3);
  const kist = person.churchMember ? churchTax(lst, person.state, p) : 0;
  return { lst, soli: so, kist, total: lst + so + kist };
}
