import { P2025 } from './2025';
import { P2026 } from './2026';

export interface TaxParams {
  year: number;
  tariff: {
    gfb: number; z2: number; z3: number; z4: number;
    a2: number; b2: number; a3: number; b3: number; c3: number;
    m4: number; c4: number; m5: number; c5: number;
  };
  soli: { rate: number; freigrenzeSingle: number; milderung: number };
  churchRate: { BY: number; BW: number; default: number };
  social: {
    kvGeneral: number; kvReduced: number; pv: number; pvChildlessExtra: number; rv: number; av: number;
    bbgKvMonthly: number; bbgRvMonthly: number; minijobLimitMonthly: number;
    /** Übergangsbereich (Midijob) üst sınırı; alt sınır = minijobLimitMonthly. */
    midijobUpperMonthly: number;
    /** Minijob'da çalışanın RV payı (18,6 − 15 = 3,6 %). */
    minijobRvEmployee: number;
    avgZusatzPct: number;
    /** Familienversicherung gelir sınırı (aylık). */
    familyInsuranceLimitMonthly: number;
  };
  /** Studentische KV: taban = BAföG Bedarfssatz; KV = taban × genel oran × 0,7 + taban × Zusatz; PV = taban × PV oranı. */
  studentInsurance: { baseMonthly: number; kvFactor: number };
  /** Alleinerziehende Entlastungsbetrag (Steuerklasse II). */
  entlastungAlleinerziehende: number;
  werbungskostenPauschale: number;
  sonderausgabenPauschale: number; vorsorgeAvCapYearly: number;
  homeofficePerDay: number;
  homeofficeMax: number;
  commutePerKm: number;
  commuteFirst20PerKm: number; // ilk 20 km için km başına (2025: 0,30; 2026: 0,38)
  erststudiumMax: number;
  sparerPauschbetrag: number;
  abgeltungRate: number;
  kinderfreibetragTotal: number;
  kindergeldMonthly: number;
  gewSt: { freibetrag: number; messzahl: number; anrechnungFaktor: number };
  kleinunternehmer: { prevYear: number; currentYear: number };
}

const ALL: Record<number, TaxParams> = { 2025: P2025, 2026: P2026 };

/** İstenen yıl yoksa en yakın tanımlı yıl döner (exact=false). */
export function getParams(year: number): { params: TaxParams; exact: boolean } {
  if (ALL[year]) return { params: ALL[year], exact: true };
  const years = Object.keys(ALL).map(Number);
  const nearest = years.reduce((a, b) => (Math.abs(b - year) < Math.abs(a - year) ? b : a));
  return { params: ALL[nearest], exact: false };
}
