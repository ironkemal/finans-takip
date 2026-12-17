import type { Cents } from './money';
import type { ExpenseCategory, RecurringExpense } from './types';

/**
 * Almanya'da tipik kayıtlı/sözleşmeli sabit giderler (şablon). Tutarlar kişiye göre değişir; yalnız
 * herkes için aynı olanlarda varsayılan var (Rundfunkbeitrag, Deutschlandticket 2026).
 * Asgari süreler: piyasada yaygın değerler; yasa üst sınırı 24 ay, süre dolunca 1 ay önceden fesih
 * (Gesetz für faire Verbraucherverträge, TKG §56). Sigortalar bu kuralın dışında (genelde 1 yıl, 3 ay önceden).
 */
export interface ExpensePreset {
  key: string;
  category: ExpenseCategory;
  interval: RecurringExpense['interval'];
  cents?: Cents;
  termMonths?: number;
  noticeMonths?: number;
  group: 'home' | 'telecom' | 'insurance' | 'mobility' | 'study' | 'subs';
}

export const EXPENSE_PRESETS: ExpensePreset[] = [
  { key: 'rent', category: 'rent', interval: 'monthly', noticeMonths: 3, group: 'home' },
  { key: 'power', category: 'utilities', interval: 'monthly', termMonths: 12, noticeMonths: 1, group: 'home' },
  { key: 'gas', category: 'utilities', interval: 'monthly', termMonths: 12, noticeMonths: 1, group: 'home' },
  { key: 'rundfunk', category: 'utilities', interval: 'quarterly', cents: 5508, group: 'home' },
  { key: 'internet', category: 'phone_internet', interval: 'monthly', termMonths: 24, noticeMonths: 1, group: 'telecom' },
  { key: 'phone', category: 'phone_internet', interval: 'monthly', termMonths: 24, noticeMonths: 1, group: 'telecom' },
  { key: 'liability', category: 'insurance_liability', interval: 'yearly', termMonths: 12, noticeMonths: 3, group: 'insurance' },
  { key: 'household', category: 'insurance_liability', interval: 'yearly', termMonths: 12, noticeMonths: 3, group: 'insurance' },
  { key: 'legal', category: 'insurance_liability', interval: 'yearly', termMonths: 12, noticeMonths: 3, group: 'insurance' },
  { key: 'car', category: 'car', interval: 'yearly', termMonths: 12, noticeMonths: 1, group: 'insurance' },
  { key: 'cartax', category: 'car', interval: 'yearly', group: 'mobility' },
  { key: 'ticket', category: 'transport', interval: 'monthly', cents: 6300, group: 'mobility' },
  { key: 'semester', category: 'study_fees', interval: 'halfyearly', group: 'study' },
  { key: 'gym', category: 'leisure', interval: 'monthly', termMonths: 12, noticeMonths: 1, group: 'subs' },
  { key: 'streaming', category: 'leisure', interval: 'monthly', group: 'subs' },
  { key: 'music', category: 'leisure', interval: 'monthly', group: 'subs' },
  { key: 'cloud', category: 'software_ai', interval: 'monthly', group: 'subs' },
  { key: 'bank', category: 'other', interval: 'monthly', group: 'subs' },
];

export const presetByKey = (k: string | undefined) => EXPENSE_PRESETS.find((p) => p.key === k);
