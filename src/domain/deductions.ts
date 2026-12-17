import type { Cents } from './money';
import type { Assignment, ExpenseCategory } from './types';

export type Treatment =
  | 'werbungskosten' | 'betriebsausgabe' | 'sonderausgabe_studium'
  | 'haushaltsnah35a' | 'sonderausgabe' | 'none';

export interface DeductionRule {
  defaultAssignment: Assignment;
  treatment: Treatment;
  capMonthlyEuro?: number;
  sharePctDefault: number;
  hintTr: string;
}

export const DEDUCTION_RULES: Record<ExpenseCategory, DeductionRule> = {
  software_ai: { defaultAssignment: 'business', treatment: 'betriebsausgabe', sharePctDefault: 100,
    hintTr: 'Yazılım/AI aboneliği iş gideridir (Betriebsausgabe). Gelir olmasa bile zarar olarak maaşından düşülebilir.' },
  phone_internet: { defaultAssignment: 'employment', treatment: 'werbungskosten', capMonthlyEuro: 20, sharePctDefault: 20,
    hintTr: 'Telefon/İnternet: iş payı genelde %20, aylık en fazla 20 € kabul edilir. Belgeyle artırılabilir.' },
  hardware: { defaultAssignment: 'business', treatment: 'betriebsausgabe', sharePctDefault: 100,
    hintTr: 'Donanım (laptop vb.): 800 € net / 1.000 € altında tek yılda gider yazılabilir; üstü amortisman gerektirir.' },
  education_literature: { defaultAssignment: 'employment', treatment: 'werbungskosten', sharePctDefault: 100,
    hintTr: 'Meslek kitabı ve kurs masrafı Werbungskosten olabilir.' },
  study_fees: { defaultAssignment: 'private', treatment: 'sonderausgabe_studium', sharePctDefault: 100,
    hintTr: 'İlk Studium masrafı Sonderausgabe (en fazla 6.000 €, devredilmez). İkinci Studium Werbungskosten olur ve devredilir.' },
  rent: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Kira özel giderdir, vergiden düşmez.' },
  utilities: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Faturalar özel giderdir.' },
  groceries: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Market özel giderdir.' },
  insurance_liability: { defaultAssignment: 'private', treatment: 'sonderausgabe', sharePctDefault: 100,
    hintTr: 'Sigortalar Vorsorgeaufwendungen sayılır; çoğu zaman üst sınır zaten dolu olduğu için etkisi yoktur.' },
  household_services: { defaultAssignment: 'private', treatment: 'haushaltsnah35a', sharePctDefault: 100,
    hintTr: 'Haushaltsnahe Dienstleistungen: işçilik kısmının %20\'si vergiden indirilir (§35a).' },
  donation: { defaultAssignment: 'private', treatment: 'sonderausgabe', sharePctDefault: 100,
    hintTr: 'Bağışlar Sonderausgabe olarak düşülür.' },
  transport: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Özel ulaşım düşülmez. İşe gidiş km üzerinden Profilde girilir.' },
  leisure: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Eğlence özel giderdir.' },
  car: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Araba masrafı özel giderdir; işe gidiş km üzerinden ayrıca hesaplanır.' },
  eating_out: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Dışarıda yemek özel giderdir.' },
  shopping: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Alışveriş özel giderdir.' },
  health: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Sağlık masrafı özel giderdir.' },
  travel: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Seyahat özel giderdir.' },
  public_fees: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Resmî harç ve cezalar özel giderdir.' },
  people: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Kişilere gönderilen para (borç, destek) özel giderdir.' },
  cash: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Nakit çekim: neye harcandığı bilinmez, özel sayılır.' },
  other: { defaultAssignment: 'private', treatment: 'none', sharePctDefault: 0, hintTr: 'Özel gider.' },
};

/** Tek bir tutarın düşülebilir kısmı: özel ise 0, değilse tutar × iş payı. */
export const deductibleCents = (amount: Cents, assignment: Assignment, sharePct: number): Cents =>
  assignment === 'private' ? 0 : Math.round((amount * sharePct) / 100);
