import { t } from '../i18n';
import type { TrKey } from '../i18n/tr';
import type { Assignment, Bundesland, ExpenseCategory } from '../domain/types';

export const STATE_OPTIONS: { value: Bundesland; label: string }[] = [
  { value: 'BW', label: 'Baden-Württemberg' }, { value: 'BY', label: 'Bayern' }, { value: 'BE', label: 'Berlin' },
  { value: 'BB', label: 'Brandenburg' }, { value: 'HB', label: 'Bremen' }, { value: 'HH', label: 'Hamburg' },
  { value: 'HE', label: 'Hessen' }, { value: 'MV', label: 'Mecklenburg-Vorpommern' }, { value: 'NI', label: 'Niedersachsen' },
  { value: 'NW', label: 'Nordrhein-Westfalen' }, { value: 'RP', label: 'Rheinland-Pfalz' }, { value: 'SL', label: 'Saarland' },
  { value: 'SN', label: 'Sachsen' }, { value: 'ST', label: 'Sachsen-Anhalt' }, { value: 'SH', label: 'Schleswig-Holstein' },
  { value: 'TH', label: 'Thüringen' },
];

export const CATEGORIES: ExpenseCategory[] = [
  'software_ai', 'phone_internet', 'hardware', 'education_literature', 'study_fees', 'rent', 'utilities', 'groceries',
  'insurance_liability', 'household_services', 'donation', 'transport', 'car', 'travel', 'eating_out', 'shopping',
  'leisure', 'health', 'public_fees', 'people', 'cash', 'other',
];
export const categoryLabel = (c: ExpenseCategory): string => t(`cat.${c}` as TrKey);
export const categoryOptions = (list: ExpenseCategory[] = CATEGORIES) =>
  list.map((c) => ({ value: c, label: categoryLabel(c) }));

export const assignmentOptions = (): { value: Assignment; label: string }[] => [
  { value: 'private', label: t('exp.assignment.private') },
  { value: 'employment', label: t('exp.assignment.employment') },
  { value: 'business', label: t('exp.assignment.business') },
];
