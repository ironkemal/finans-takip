import type { TaxParams } from './index';

// Kaynaklar: docs/specs/2026-12-16-arastirma-notlari.md. Tarife katsayıları elle doğrulandı.
// Grundfreibetrag, Soli Freigrenze, BBG, Minijob 603 €, Kindergeld 259 €, Kinderfreibetrag 9.756 €,
// Pendler 0,38 €/km (1. km'den), Übergangsbereich 2.000 € ve öğrenci KV tabanı (855 €) birden çok
// ikincil kaynakta tutarlı (papierkram, ISAR, TK, AOK, DRV); resmi metinle (BGBl/BMF) son kontrol bekliyor.
export const P2026: TaxParams = {
  year: 2026,
  tariff: {
    gfb: 12348, z2: 17799, z3: 69878, z4: 277825,
    a2: 914.51, b2: 1400, a3: 173.1, b3: 2397, c3: 1034.87,
    m4: 0.42, c4: 11135.63, m5: 0.45, c5: 19470.38,
  },
  soli: { rate: 0.055, freigrenzeSingle: 20350, milderung: 0.119 },
  churchRate: { BY: 0.08, BW: 0.08, default: 0.09 },
  social: {
    kvGeneral: 0.146, kvReduced: 0.14, pv: 0.036, pvChildlessExtra: 0.006, rv: 0.186, av: 0.026,
    bbgKvMonthly: 5812.5, bbgRvMonthly: 8450, minijobLimitMonthly: 603,
    midijobUpperMonthly: 2000, minijobRvEmployee: 0.036, avgZusatzPct: 2.9, familyInsuranceLimitMonthly: 565,
  },
  studentInsurance: { baseMonthly: 855, kvFactor: 0.7 },
  entlastungAlleinerziehende: 4260,
  werbungskostenPauschale: 1230,
  sonderausgabenPauschale: 36,
  vorsorgeAvCapYearly: 1900, // §39b Abs. 2 S. 5 Nr. 3 e EStG
  homeofficePerDay: 6,
  homeofficeMax: 1260,
  commutePerKm: 0.38,
  commuteFirst20PerKm: 0.38,
  erststudiumMax: 6000,
  sparerPauschbetrag: 1000,
  abgeltungRate: 0.25,
  kinderfreibetragTotal: 9756,
  kindergeldMonthly: 259,
  gewSt: { freibetrag: 24500, messzahl: 0.035, anrechnungFaktor: 4.0 },
  kleinunternehmer: { prevYear: 25000, currentYear: 100000 },
};
