import type { IncomeSource, Profile, TaxInput } from './types';

/**
 * v1 profilini v2'ye çevirir:
 * - maritalStatus 'married' + partner yok → partner (nikâh tarihi bilinmiyor: önceki yıl başı varsayılır)
 * - spouse.grossYearlyCents → partnere ait yıllık brüt maaş geliri (yıl başından)
 * - healthInsurance yalnız gkv/pkv idi; olduğu gibi kalır.
 * Saf fonksiyon: aynı girdi için aynı id'yi üretir (tekrar çalıştırmak güvenli).
 */
export function migrateProfile(profile: Profile, incomes: IncomeSource[]): { profile: Profile; incomes: IncomeSource[]; changed: boolean } {
  if (profile.partner || profile.maritalStatus !== 'married') {
    return { profile, incomes, changed: false };
  }
  const sp = profile.spouse;
  const next: Profile = {
    ...profile,
    partner: {
      birthYear: profile.birthYear, churchMember: sp?.churchMember ?? false, healthInsurance: 'gkv',
      zusatzbeitragPct: profile.zusatzbeitragPct, student: { enrolled: false, kind: 'none' },
      marriageDate: `${profile.taxYear - 1}-01-01`, sharedBudget: true,
    },
    spouse: undefined,
  };
  const extra: IncomeSource[] = [];
  if (sp?.employed && sp.grossYearlyCents > 0 && !incomes.some((i) => i.id === 'legacy-spouse')) {
    extra.push({
      id: 'legacy-spouse', kind: 'employment', label: 'Eşin maaşı', owner: 'partner',
      grossYearlyCents: sp.grossYearlyCents, startDate: `${profile.taxYear}-01-01`,
      withheldLohnsteuerYTDCents: sp.withheldLohnsteuerCents > 0 ? sp.withheldLohnsteuerCents : undefined,
    });
  }
  return { profile: next, incomes: [...incomes, ...extra], changed: true };
}

export function normalizeInput(input: TaxInput): TaxInput {
  const m = migrateProfile(input.profile, input.incomes);
  return m.changed ? { ...input, profile: m.profile, incomes: m.incomes } : input;
}
