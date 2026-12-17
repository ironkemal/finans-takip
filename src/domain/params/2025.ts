import type { TaxParams } from './index';

// DİKKAT: 2026 dosyasındaki uyarı geçerli; değerleri resmi kaynakla doğrula.
export const P2025: TaxParams = {
  year: 2025,
  tariff: {
    gfb: 12096, z2: 17443, z3: 68480, z4: 277825,
    a2: 932.3, b2: 1400, a3: 176.64, b3: 2397, c3: 1015.13,
    m4: 0.42, c4: 10911.92, m5: 0.45, c5: 19246.67,
  },
  soli: { rate: 0.055, freigrenzeSingle: 19950, milderung: 0.119 },
  churchRate: { BY: 0.08, BW: 0.08, default: 0.09 },
  social: {
    kvGeneral: 0.146, kvReduced: 0.14, pv: 0.036, pvChildlessExtra: 0.006, rv: 0.186, av: 0.026,
    bbgKvMonthly: 5512.5, bbgRvMonthly: 8050, minijobLimitMonthly: 556,
    midijobUpperMonthly: 2000, minijobRvEmployee: 0.036, avgZusatzPct: 2.5, familyInsuranceLimitMonthly: 535,
  },
  studentInsurance: { baseMonthly: 855, kvFactor: 0.7 },
  entlastungAlleinerziehende: 4260,
  werbungskostenPauschale: 1230,
  sonderausgabenPauschale: 36,
  vorsorgeAvCapYearly: 0, // AV payı Lohnsteuer'de 2026'dan itibaren
  homeofficePerDay: 6,
  homeofficeMax: 1260,
  commutePerKm: 0.38,
  commuteFirst20PerKm: 0.3,
  erststudiumMax: 6000,
  sparerPauschbetrag: 1000,
  abgeltungRate: 0.25,
  kinderfreibetragTotal: 9600,
  kindergeldMonthly: 255,
  gewSt: { freibetrag: 24500, messzahl: 0.035, anrechnungFaktor: 4.0 },
  kleinunternehmer: { prevYear: 25000, currentYear: 100000 },
};
