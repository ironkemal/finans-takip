import type { Cents } from './money';
import type { TaxParams } from './params';
import type { Bundesland, InsuranceType, Owner, PersonInfo, Profile, TaxClass } from './types';

/** Vergi/sigorta hesabında bir kişiyi temsil eden düz görünüm. */
export interface Person {
  owner: Owner;
  birthYear: number;
  churchMember: boolean;
  state: Bundesland;
  insurance: InsuranceType;
  zusatzPct: number;
  insuranceMonthlyCents?: Cents;
  insuranceSince?: string;
  childless: boolean;
  student: PersonInfo['student'];
  taxClassSingle?: 1 | 2;
  taxClassMarried?: 3 | 4 | 5;
}

const year = (iso?: string) => (iso ? Number(iso.slice(0, 4)) : undefined);
const ymOf = (iso: string) => iso.slice(0, 7);

/** Profil + sahip → kişi görünümü. Partner yoksa partner için self bilgileri döner (kullanılmamalı). */
export function personOf(profile: Profile, owner: Owner = 'self'): Person {
  const childless = profile.children.length === 0;
  const src: PersonInfo = owner === 'partner' && profile.partner ? profile.partner : {
    birthYear: profile.birthYear, churchMember: profile.churchMember, healthInsurance: profile.healthInsurance,
    zusatzbeitragPct: profile.zusatzbeitragPct, insuranceMonthlyCents: profile.insuranceMonthlyCents,
    insuranceSince: profile.insuranceSince,
    student: profile.student, taxClassSingle: profile.taxClassSingle, taxClassMarried: profile.taxClassMarried,
  };
  return {
    owner, birthYear: src.birthYear, churchMember: src.churchMember, state: profile.state,
    insurance: src.healthInsurance ?? 'gkv', zusatzPct: src.zusatzbeitragPct ?? 2.9,
    insuranceMonthlyCents: src.insuranceMonthlyCents, insuranceSince: src.insuranceSince, childless, student: src.student ?? { enrolled: false, kind: 'none' },
    taxClassSingle: src.taxClassSingle, taxClassMarried: src.taxClassMarried,
  };
}

/**
 * Zusammenveranlagung (Splitting) bu yıl mümkün mü? §26 EStG: yıl içinde tek gün bile evli ve
 * ayrı yaşamıyorsa tüm yıl için. Ayrılık yılı son kez; vefat yılı + ertesi yıl (Gnadensplitting, §32a VI).
 */
export function splittingYear(profile: Profile, y: number): boolean {
  const pt = profile.partner;
  const m = year(pt?.marriageDate);
  if (!pt || m === undefined || m > y) return false;
  const sep = year(pt.separationDate);
  const death = year(pt.deathDate);
  if (death !== undefined) return y <= death + 1 && (sep === undefined || sep >= death);
  if (sep !== undefined && sep < y) return false;
  return true;
}

/** Partnerle ortak beyan mı (vefat sonrası Gnadensplitting'de partner geliri yoktur). */
export function jointAssessment(profile: Profile, y: number): boolean {
  const pt = profile.partner;
  if (!splittingYear(profile, y) || !pt) return false;
  const death = year(pt.deathDate);
  return death === undefined || y <= death;
}

/**
 * Bir ayda kesinti için geçerli Steuerklasse.
 * - İkinci asıl iş: VI
 * - Nikâh ayından itibaren: seçilen (III/IV/V), varsayılan IV
 * - Ayrılıktan sonraki 1 Ocak'tan itibaren: I/II
 * - Eş vefatı: o yıl ve ertesi yıl III (sağ kalan için)
 */
export function taxClassAt(profile: Profile, owner: Owner, ym: string, secondaryJob = false): TaxClass {
  if (secondaryJob) return 6;
  const person = personOf(profile, owner);
  const single: TaxClass = person.taxClassSingle ?? 1;
  const pt = profile.partner;
  if (!pt?.marriageDate || ymOf(pt.marriageDate) > ym) return single;
  const y = Number(ym.slice(0, 4));
  if (pt.deathDate && ymOf(pt.deathDate) <= ym) {
    if (owner === 'partner') return single;
    return y <= Number(pt.deathDate.slice(0, 4)) + 1 ? 3 : single;
  }
  if (pt.separationDate && y > Number(pt.separationDate.slice(0, 4))) return single;
  return person.taxClassMarried ?? 4;
}

/** Yıl içindeki yaş (yıl − doğum yılı; doğum günü bilinmediği için yıl sonu yaşı). */
export const ageIn = (p: Person, y: number) => y - p.birthYear;

/**
 * Kişinin kendi ödediği aylık KV+PV (maaştan kesilmeyen): öğrenci sigortası formülle hesaplanır
 * (taban × %14,6 × 0,7 + taban × Zusatz; PV taban × %3,6 [+0,6 çocuksuz ≥23]); PKV/gönüllü girilen tutar.
 */
export function ownInsuranceMonthlyCents(person: Person, y: number, p: TaxParams): Cents {
  if (person.insuranceMonthlyCents !== undefined && person.insurance !== 'gkv' && person.insurance !== 'family') {
    return person.insuranceMonthlyCents;
  }
  if (person.insurance !== 'student') return 0;
  const b = p.studentInsurance.baseMonthly;
  const kv = Math.round(b * p.social.kvGeneral * p.studentInsurance.kvFactor * 100) / 100
    + Math.round(b * (person.zusatzPct / 100) * 100) / 100;
  const childlessExtra = person.childless && ageIn(person, y) >= 23 ? p.social.pvChildlessExtra : 0;
  const pv = Math.round(b * (p.social.pv + childlessExtra) * 100) / 100;
  return Math.round((kv + pv) * 100);
}
