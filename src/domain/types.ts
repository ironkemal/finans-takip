import type { Cents } from './money';

export type Bundesland =
  | 'BW' | 'BY' | 'BE' | 'BB' | 'HB' | 'HH' | 'HE' | 'MV'
  | 'NI' | 'NW' | 'RP' | 'SL' | 'SN' | 'ST' | 'SH' | 'TH';
export type Assignment = 'private' | 'employment' | 'business';

export interface Profile {
  taxYear: number;
  state: Bundesland;
  maritalStatus: 'single' | 'married';
  birthYear: number;
  churchMember: boolean;
  spouse?: {
    churchMember: boolean;
    employed: boolean;
    grossYearlyCents: Cents;
    withheldLohnsteuerCents: Cents;
  };
  children: { birthYear: number }[];
  healthInsurance: 'gkv' | 'pkv';
  zusatzbeitragPct: number; // ör. 2.9
  student: { enrolled: boolean; kind: 'erststudium' | 'zweitstudium' | 'none' };
  employmentStart?: string; // ISO tarih
  homeofficeDays: number;
  commuteKm: number;
  commuteDays: number;
}

export type IncomeKind =
  | 'employment' | 'minijob' | 'werkstudent' | 'business' | 'ug_salary' | 'ug_dividend';

/** Kullanıcının girdiği biçim: brüt/net ve aylık/yıllık. Formu aynen yeniden açabilmek için saklanır. */
export interface IncomeEntry {
  basis: 'gross' | 'net';
  period: 'monthly' | 'yearly';
  amountCents: Cents;
}
/** Bordrodan bilinen aylık kesintiler (hepsi isteğe bağlı; boşsa tahmin edilir). */
export interface KnownDeductions {
  kvPvMonthlyCents?: Cents; // Kranken- + Pflegeversicherung
  rvAvMonthlyCents?: Cents; // Renten- + Arbeitslosenversicherung
  taxMonthlyCents?: Cents; // Lohnsteuer + Soli + Kirchensteuer toplamı
}
/** Haftalık çalışma düzeni (ortalama): homeoffice ve işe gidiş günleri buradan yıla çevrilir. */
export interface WorkPattern {
  officeDaysPerWeek: number;
  homeDaysPerWeek: number;
  commuteKm: number; // tek yön, bilinmiyorsa 0
  weeksPerYear: number; // varsayılan 46
}

export interface IncomeSource {
  id: string;
  kind: IncomeKind;
  label: string;
  grossMonthlyCents?: Cents;
  grossYearlyCents?: Cents;
  startDate?: string;
  endDate?: string;
  withheldLohnsteuerYTDCents?: Cents;
  ugSalarySocialInsured?: boolean;
  entry?: IncomeEntry;
  deductions?: KnownDeductions;
  netMonthlyCents?: Cents; // hesaplanmış/girilmiş aylık net (nakit akışında kullanılır)
  weeklyHours?: number; // Werkstudent
  workPattern?: WorkPattern;
  business?: {
    type: 'gewerbe' | 'freiberuf';
    expectedRevenueYearlyCents: Cents;
    hebesatzPct: number;
    kleinunternehmer: boolean;
    previousYearRevenueCents: Cents;
  };
}

export type ExpenseCategory =
  | 'software_ai' | 'phone_internet' | 'hardware' | 'education_literature' | 'study_fees'
  | 'rent' | 'utilities' | 'groceries' | 'insurance_liability' | 'household_services'
  | 'donation' | 'transport' | 'leisure' | 'other';

export interface RecurringExpense {
  id: string;
  label: string;
  amountCents: Cents;
  interval: 'monthly' | 'quarterly' | 'yearly';
  startDate: string;
  endDate?: string;
  category: ExpenseCategory;
  assignment: Assignment;
  businessSharePct: number;
  paidVia: 'sparkasse' | 'klarna' | 'other';
}

export interface Transaction {
  id: string;
  date: string;
  amountCents: Cents;
  label: string;
  category: ExpenseCategory;
  source: 'manual' | 'sparkasse_csv' | 'klarna';
  assignment: Assignment;
  businessSharePct: number;
  isKlarnaSettlement: boolean;
  importHash?: string;
  matchedRecurringId?: string;
}

export interface TaxInput {
  profile: Profile;
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  transactions: Transaction[];
}
