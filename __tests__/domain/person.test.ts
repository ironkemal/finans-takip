import { P2026 } from '../../src/domain/params/2026';
import { jointAssessment, ownInsuranceMonthlyCents, personOf, splittingYear, taxClassAt } from '../../src/domain/person';
import type { Partner, Profile } from '../../src/domain/types';
import { baseProfile } from '../helpers/profile';

const partner = (o: Partial<Partner> = {}): Partner => ({
  birthYear: 1997, churchMember: false, healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, sharedBudget: true, ...o,
});
const withP = (o: Partial<Partner>): Profile => ({ ...baseProfile, partner: partner(o) });

test('öğrenci sigortası 2026 (TK %2,69): 23 yaş altı 141,16 €, 23+ çocuksuz 146,29 €', () => {
  const young = personOf({ ...baseProfile, birthYear: 2005, healthInsurance: 'student', zusatzbeitragPct: 2.69 });
  const old = personOf({ ...baseProfile, birthYear: 2000, healthInsurance: 'student', zusatzbeitragPct: 2.69 });
  expect(ownInsuranceMonthlyCents(young, 2026, P2026)).toBe(14116);
  expect(ownInsuranceMonthlyCents(old, 2026, P2026)).toBe(14629);
});

test('girilen sabit öğrenci primi formülün yerine geçer; aile sigortası 0', () => {
  expect(ownInsuranceMonthlyCents(personOf({ ...baseProfile, healthInsurance: 'student', insuranceMonthlyCents: 15000 }), 2026, P2026)).toBe(15000);
  expect(ownInsuranceMonthlyCents(personOf({ ...baseProfile, healthInsurance: 'family' }), 2026, P2026)).toBe(0);
});

test('8 Ocak 2027 nikâh: 2026 bekâr, 2027 tüm yıl Splitting', () => {
  const p = withP({ marriageDate: '2027-01-08' });
  expect(splittingYear(p, 2026)).toBe(false);
  expect(splittingYear(p, 2027)).toBe(true);
  expect(taxClassAt(p, 'self', '2026-12')).toBe(1);
  expect(taxClassAt(p, 'self', '2027-01')).toBe(4);
  expect(taxClassAt(p, 'partner', '2027-02')).toBe(4);
});

test('Aralık nikâhı bile tüm yıl için Splitting verir', () => {
  expect(splittingYear(withP({ marriageDate: '2026-12-31' }), 2026)).toBe(true);
});

test('III/V seçimi; ikinci iş VI', () => {
  const p: Profile = { ...withP({ marriageDate: '2025-05-01', taxClassMarried: 5 }), taxClassMarried: 3 };
  expect(taxClassAt(p, 'self', '2026-03')).toBe(3);
  expect(taxClassAt(p, 'partner', '2026-03')).toBe(5);
  expect(taxClassAt(p, 'self', '2026-03', true)).toBe(6);
});

test('ayrılık: o yıl son kez Splitting, ertesi 1 Ocak I', () => {
  const p = withP({ marriageDate: '2020-01-01', separationDate: '2026-06-01' });
  expect(splittingYear(p, 2026)).toBe(true);
  expect(splittingYear(p, 2027)).toBe(false);
  expect(taxClassAt(p, 'self', '2026-12')).toBe(4);
  expect(taxClassAt(p, 'self', '2027-01')).toBe(1);
});

test('vefat: o yıl ortak, ertesi yıl Gnadensplitting (ortak değil), sağ kalan III', () => {
  const p = withP({ marriageDate: '2020-01-01', deathDate: '2026-03-10' });
  expect(jointAssessment(p, 2026)).toBe(true);
  expect(splittingYear(p, 2027)).toBe(true);
  expect(jointAssessment(p, 2027)).toBe(false);
  expect(splittingYear(p, 2028)).toBe(false);
  expect(taxClassAt(p, 'self', '2027-06')).toBe(3);
  expect(taxClassAt(p, 'self', '2028-01')).toBe(1);
});
