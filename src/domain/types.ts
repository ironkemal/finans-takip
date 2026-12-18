import type { Cents } from './money';

export type Bundesland =
  | 'BW' | 'BY' | 'BE' | 'BB' | 'HB' | 'HH' | 'HE' | 'MV'
  | 'NI' | 'NW' | 'RP' | 'SL' | 'SN' | 'ST' | 'SH' | 'TH';
export type Assignment = 'private' | 'employment' | 'business';

/**
 * Sağlık sigortası tipi:
 * - gkv: işten zorunlu (maaştan % kesilir)
 * - student: studentische KV (sabit aylık, maaştan kesilmez, kişi kendisi öder)
 * - family: Familienversicherung (ücretsiz)
 * - pkv: özel (sabit aylık prim)
 * - voluntary: gönüllü GKV (serbest çalışan; sabit aylık, kişi öder)
 */
export type InsuranceType = 'gkv' | 'student' | 'family' | 'pkv' | 'voluntary';
export type TaxClass = 1 | 2 | 3 | 4 | 5 | 6;

/** Bir kişiye (sen ya da eş/partner) ait, vergi/sigortayı etkileyen bilgiler. */
export interface PersonInfo {
  birthYear: number;
  churchMember: boolean;
  healthInsurance: InsuranceType;
  zusatzbeitragPct: number;
  /** student/pkv/voluntary için kişinin kendi ödediği aylık KV+PV (boşsa tahmin). */
  insuranceMonthlyCents?: Cents;
  /** Kendi ödediği sigortanın başladığı ay (YYYY-MM); önceki aylarda gider sayılmaz. */
  insuranceSince?: string;
  student: { enrolled: boolean; kind: 'erststudium' | 'zweitstudium' | 'none'; until?: string };
  /** Bekârken I (çocukluysa II seçilebilir); evlilikte IV varsayılan, III/V seçilebilir. */
  taxClassSingle?: 1 | 2;
  taxClassMarried?: 3 | 4 | 5;
}

/** Partner/eş ve tarihli yaşam olayları. Evlilik yılı ve sonrası: Zusammenveranlagung (Splitting). */
export interface Partner extends PersonInfo {
  name?: string;
  /** Nikâh tarihi (geçmiş ya da planlanan). Boşsa evli değil. */
  marriageDate?: string;
  /** Kalıcı ayrılık tarihi (boşanma değil, ayrı yaşamaya başlama). */
  separationDate?: string;
  /** Vefat tarihi (Witwensplitting: o yıl + ertesi yıl). */
  deathDate?: string;
  /** Partnerin gelir/giderleri aylık bütçeye dahil mi (ortak kasa). */
  sharedBudget: boolean;
}

export interface Profile {
  taxYear: number;
  state: Bundesland;
  /** Eski alan; artık partner.marriageDate'ten türetilir (bkz. maritalFor). */
  maritalStatus: 'single' | 'married';
  birthYear: number;
  churchMember: boolean;
  partner?: Partner;
  /** v1 alanı (yalnız eski veriyi taşımak için okunur). */
  spouse?: {
    churchMember: boolean;
    employed: boolean;
    grossYearlyCents: Cents;
    withheldLohnsteuerCents: Cents;
  };
  /** birthMonth biliniyorsa Kindergeld o aydan başlar. */
  children: { birthYear: number; birthMonth?: number }[];
  healthInsurance: InsuranceType;
  zusatzbeitragPct: number; // ör. 2.9
  insuranceMonthlyCents?: Cents;
  insuranceSince?: string;
  /** Banka hesabının sahibi (adı soyadı): kendi hesapların arası transferler harcama/gelir sayılmaz. */
  accountHolder?: string;
  student: { enrolled: boolean; kind: 'erststudium' | 'zweitstudium' | 'none'; until?: string };
  taxClassSingle?: 1 | 2;
  taxClassMarried?: 3 | 4 | 5;
  employmentStart?: string; // ISO tarih
  homeofficeDays: number;
  commuteKm: number;
  commuteDays: number;
}

export type IncomeKind =
  | 'employment' | 'minijob' | 'werkstudent' | 'business' | 'ug_salary' | 'ug_dividend'
  | 'benefit' // ALG I, Elterngeld, Krankengeld…: vergisiz ama Progressionsvorbehalt
  | 'other'; // Kindergeld dışı vergisiz/diğer net gelir (aile desteği, BAföG…)
export type Owner = 'self' | 'partner';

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

/**
 * Bir gelirin belirli aydan itibaren yeni tutarı. Yalnız verilen alanlar değişir:
 * entry (brüt/net) ya da saatlik ücret / haftalık saat. grossMonthlyCents kaydederken çözülür.
 */
export interface IncomeChange {
  from: string; // YYYY-MM
  entry?: IncomeEntry;
  hourlyRateCents?: Cents;
  weeklyHours?: number;
  /** Çözülmüş aylık brüt (net girildiyse `from` ayının Steuerklasse'si ile). */
  grossMonthlyCents?: Cents;
  note?: string;
}

export interface IncomeSource {
  id: string;
  kind: IncomeKind;
  label: string;
  owner?: Owner; // varsayılan self
  /** İkinci asıl iş (Steuerklasse VI). */
  secondaryJob?: boolean;
  /** Saatlik ücretle çalışan (Werkstudent vb.): brüt aylık = ücret × haftalık saat × 52/12. */
  hourlyRateCents?: Cents;
  /** Minijob'da RV muafiyeti (Befreiung) seçildi mi. */
  minijobRvExempt?: boolean;
  grossMonthlyCents?: Cents;
  grossYearlyCents?: Cents;
  startDate?: string;
  endDate?: string;
  withheldLohnsteuerYTDCents?: Cents;
  ugSalarySocialInsured?: boolean;
  entry?: IncomeEntry;
  deductions?: KnownDeductions;
  netMonthlyCents?: Cents; // hesaplanmış/girilmiş aylık net (nakit akışında kullanılır)
  /** Net↔brüt çözümünün yapıldığı ay (girilen net o ayın Steuerklasse'sine göredir). */
  resolvedAt?: string;
  weeklyHours?: number; // Werkstudent
  /**
   * Maaşın hesaba geçtiği ay: 0 = çalışılan ay içinde, 1 = sonraki ay (ör. 1 Ağustos'ta başlanan
   * işin maaşı 1 Eylül'de yatar). Boşsa çalışan gelirlerinde 1, diğerlerinde 0 (bkz. payLagOf).
   * Vergi her zaman çalışılan aya/yıla yazılır (EStG §38a Abs. 1, §11 Abs. 1 S. 4).
   */
  payLag?: 0 | 1;
  /** Zaman içindeki tutar değişiklikleri (zam, saat/ücret değişimi), `from` ayından itibaren geçerli. */
  changes?: IncomeChange[];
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
  | 'donation' | 'transport' | 'leisure' | 'other'
  | 'car' | 'eating_out' | 'shopping' | 'health' | 'travel' | 'public_fees' | 'people' | 'cash';

export interface RecurringExpense {
  id: string;
  label: string;
  amountCents: Cents;
  /** once: tek seferlik (başlangıç ayında). */
  interval: 'monthly' | 'quarterly' | 'halfyearly' | 'yearly' | 'once';
  /** İlk ödeme / sözleşme başlangıcı. Sonraki ödemeler buradan interval adımlarıyla. */
  startDate: string;
  /** Son ödeme ayı (dahil) ya da sözleşmenin bittiği tarih. */
  endDate?: string;
  /** 3/6/12 aylık ödemeyi bütçede aylara böl (kenara ayır, varsayılan) ya da ödendiği ayda göster. */
  spread?: boolean;
  /** Sözleşme: asgari süre (Mindestlaufzeit) ve fesih süresi (Kündigungsfrist). */
  contract?: { minTermMonths: number; noticeMonths: number };
  /** Hangi hazır şablondan oluşturuldu (öneri listesinde tekrar gösterilmesin). */
  presetKey?: string;
  /** Fiyat değişiklikleri (zam/indirim), `from` ayından itibaren yeni tutar. */
  changes?: { from: string; amountCents: Cents }[];
  category: ExpenseCategory;
  assignment: Assignment;
  businessSharePct: number;
  paidVia: 'sparkasse' | 'klarna' | 'other';
  owner?: Owner; // iş gideri kimin Werbungskosten'i (varsayılan self)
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
  /** Kullanıcı elle düzeltti: aynı döküm tekrar alınınca üzerine yazılmaz. */
  edited?: boolean;
}

export interface TaxInput {
  profile: Profile;
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  transactions: Transaction[];
}

/** Bir gelirin belirli bir aydaki gerçek net tutarı (bordrodan; maaş saatle değiştiğinde). */
export interface MonthActual {
  incomeId: string;
  month: string; // YYYY-MM
  netCents: Cents;
}

/**
 * Was-wäre-wenn (Planla): gerçek kayıtlara dokunmayan varsayımsal değişiklik.
 * - add: yeni gelir/gider (gelirde tür + brüt/net ile; vergi/sigorta hesaplanır)
 * - change: mevcut gelirin/giderin tutarı `start` ayından itibaren (bitişte eski tutara döner)
 * - remove: mevcut gelir/gider `start` ayından itibaren yok (iş bırakma, sözleşme feshi)
 * op yoksa eski kayıt: add, aylık net.
 */
export interface ScenarioItem {
  id: string;
  label: string;
  op?: 'add' | 'change' | 'remove';
  type: 'income' | 'expense';
  owner?: Owner;
  /** change/remove: hedef gelirin/giderin id'si. */
  refId?: string;
  /** add/change gider: aylık tutar; add gelir: entry tutarı (aylık). */
  monthlyCents: Cents;
  /** add gelir: tür ve tutarın brüt mü net mi olduğu. */
  incomeKind?: IncomeKind;
  basis?: 'gross' | 'net';
  /** change gelir: yeni değer (entry ya da saatlik). */
  incomeChange?: Omit<IncomeChange, 'from' | 'grossMonthlyCents'>;
  start: string; // YYYY-MM
  end?: string; // YYYY-MM (dahil)
  active: boolean;
}

/** Uygulama ayarları: görünüm ve kişisel hedefler (vergi hesabını etkilemez). */
export interface Prefs {
  theme: 'system' | 'light' | 'dark';
  /** Tutarları •••• olarak gizle (başkasının yanında açarken). */
  hideAmounts: boolean;
  /** Aylık birikim hedefi. */
  savingsGoalCents?: number;
  /** Aylık değişken harcama sınırı. */
  spendingLimitCents?: number;
  showTaxOnHome: boolean;
  showTips: boolean;
}

export const DEFAULT_PREFS: Prefs = { theme: 'system', hideAmounts: false, showTaxOnHome: true, showTips: true };
