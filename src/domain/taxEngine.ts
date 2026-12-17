import { t } from '../i18n';
import { activeMonths, deductibleYearly, yearlyAmount } from './annualize';
import { deductibleCents } from './deductions';
import { actualsMap, actualKey, incomeInMonth } from './incomeMonth';
import { normalizeInput } from './migrate';
import { monthsOfYear } from './months';
import { getParams } from './params';
import { jointAssessment, ownInsuranceMonthlyCents, personOf, splittingYear } from './person';
import { churchTax, soli } from './surcharges';
import { incomeTax, marginalRate } from './tariff';
import { tradeTax } from './tradeTax';
import type { Assignment, ExpenseCategory, MonthActual, Owner, TaxInput } from './types';

export interface TaxResult {
  year: number;
  paramsExact: boolean;
  /** Bu sonuç kimi kapsıyor: yalnız ben, ortak (Zusammenveranlagung) ya da yalnız partner. */
  scope: 'self' | 'joint' | 'partner';
  social: { total: number; bySource: Record<string, number> };
  einkuenfte: { employment: number; business: number; capitalSeparate: number };
  werbungskosten: { actual: number; pauschale: number; used: number; items: { label: string; amount: number }[] };
  businessExpenses: number;
  verlustausgleich: number;
  sonderausgaben: { vorsorge: number; studium: number; church: number; pauschale: number; total: number };
  verlustvortrag: number;
  zvE: number;
  splitting: boolean;
  progression: { benefits: number; rate: number };
  est: number;
  soli: number;
  kirchensteuer: number;
  ermaessigung35a: number;
  gewerbe: { gewSt: number; anrechnung: number };
  abgeltung: { tax: number; soli: number; church: number };
  totalTax: number;
  withheld: { lohnsteuer: number; estimated: boolean; bySource: Record<string, number> };
  refund: number; // >0 iade, <0 ödeme
  marginalRate: number;
  notes: string[];
}

interface Item { label: string; amount: number; deductible: number; assignment: Assignment; category: ExpenseCategory; owner: Owner }

const r2 = (x: number) => Math.round(x * 100) / 100;
const E = (c: number) => c / 100;

/**
 * Yıllık gelir vergisi tahmini. Kapsam:
 * - Partnerle o yıl evliyse (yıl içinde tek gün yeter) ortak beyan + Splitting; değilse yalnız "ben".
 * - who='partner': partnerin kendi (bekâr) beyanı — ayrı veriliyorsa.
 * Kesilen Lohnsteuer her ay o ayın Steuerklasse'si ve "maaş 12 ay sürecek" varsayımıyla toplanır;
 * yıl ortasında başlayan işte fazla kesinti → iade olarak çıkar.
 */
export function computeTax(input: TaxInput, actuals: MonthActual[] = [], who: 'auto' | 'partner' = 'auto'): TaxResult {
  const { profile, incomes, recurring, transactions } = normalizeInput(input);
  const year = profile.taxYear;
  const { params: p, exact } = getParams(year);
  const joint = who === 'auto' && jointAssessment(profile, year);
  const splitting = who === 'auto' && splittingYear(profile, year);
  const owners: Owner[] = who === 'partner' ? ['partner'] : joint ? ['self', 'partner'] : ['self'];
  const scope: TaxResult['scope'] = who === 'partner' ? 'partner' : joint ? 'joint' : 'self';
  const mine = (o: Owner | undefined) => owners.includes(o ?? 'self');
  const persons = Object.fromEntries(owners.map((o) => [o, personOf(profile, o)])) as Record<Owner, ReturnType<typeof personOf>>;
  const acts = actualsMap(actuals);

  const notes: string[] = [t('note.estimate')];
  if (!exact) notes.push(t('note.paramsFallback', { year: p.year }));
  if (owners.some((o) => persons[o].insurance === 'pkv')) notes.push(t('note.pkv'));
  if (splitting && !joint) notes.push(t('note.gnadensplitting'));

  // ---- Gider kalemleri (sabit + tekil; Klarna mutabakatı ve eşleşmişler hariç)
  const items: Item[] = recurring.filter((r) => mine(r.owner)).map((r) => ({
    label: r.label, amount: E(yearlyAmount(r, year)), deductible: E(deductibleYearly(r, year)),
    assignment: r.assignment, category: r.category, owner: r.owner ?? 'self',
  }));
  for (const x of transactions) {
    if (x.date.slice(0, 4) !== String(year) || x.isKlarnaSettlement || x.matchedRecurringId) continue;
    if (!owners.includes('self')) continue; // tekil harcamalar "ben"e yazılır
    items.push({
      label: x.label, amount: E(x.amountCents),
      deductible: E(deductibleCents(x.amountCents, x.assignment, x.businessSharePct)),
      assignment: x.assignment, category: x.category, owner: 'self',
    });
  }
  const sum = (xs: Item[], f: (i: Item) => number) => xs.reduce((a, i) => a + f(i), 0);
  const regular = items.filter((i) => i.category !== 'study_fees');

  // ---- Gelirler: ay ay
  const empGross: Record<string, number> = {};
  let businessRevenue = 0, dividends = 0, benefits = 0, socialTotal = 0, withheld = 0, vorsorge = 0;
  let estimated = false;
  let hebesatz: number | undefined;
  const bySource: Record<string, number> = {};
  const withheldBySource: Record<string, number> = {};
  const homeDays: Record<string, number> = {};
  const commutes: Record<string, { days: number; km: number }[]> = {};
  const hasPattern: Record<string, boolean> = {};
  const kvDeducted: Record<string, boolean> = {};
  const months = monthsOfYear(year);

  for (const inc of incomes) {
    if (!mine(inc.owner)) continue;
    const owner = inc.owner ?? 'self';
    let gross = 0, soc = 0, w = 0, vs = 0;
    for (const m of months) {
      const f = incomeInMonth(inc, m, profile, p, acts.get(actualKey(inc.id, m)));
      if (!f) continue;
      gross += f.gross;
      soc += f.est.social;
      w += f.est.tax;
      vs += f.est.rv + f.est.kv * 0.96 + f.est.pv;
      if (f.est.kv + f.est.pv > 0) kvDeducted[owner] = true;
    }
    if (inc.kind === 'business') {
      businessRevenue += gross;
      if (inc.business?.type === 'gewerbe' && hebesatz === undefined) hebesatz = inc.business.hebesatzPct;
      continue;
    }
    if (inc.kind === 'ug_dividend') { dividends += gross; continue; }
    if (inc.kind === 'benefit') { benefits += gross; continue; }
    if (inc.kind === 'other') continue;
    bySource[inc.id] = r2(soc);
    socialTotal += soc;
    vorsorge += vs;
    if (inc.kind === 'minijob') continue; // pauschal vergilendirilir, beyana girmez
    empGross[owner] = (empGross[owner] ?? 0) + gross;
    if (inc.withheldLohnsteuerYTDCents !== undefined && inc.deductions?.taxMonthlyCents === undefined) {
      const lst = E(inc.withheldLohnsteuerYTDCents);
      const person = persons[owner];
      w = lst + soli(lst, p, false) + (person.churchMember ? churchTax(lst, person.state, p) : 0);
    } else if (inc.deductions?.taxMonthlyCents === undefined && w > 0) estimated = true;
    withheld += w;
    withheldBySource[inc.id] = r2(w);
    const n = activeMonths(inc.startDate, inc.endDate, year);
    if (inc.workPattern && n > 0 && inc.kind !== 'ug_salary') {
      const weeks = (inc.workPattern.weeksPerYear * n) / 12;
      homeDays[owner] = (homeDays[owner] ?? 0) + inc.workPattern.homeDaysPerWeek * weeks;
      (commutes[owner] ??= []).push({ days: inc.workPattern.officeDaysPerWeek * weeks, km: inc.workPattern.commuteKm });
      hasPattern[owner] = true;
    }
  }
  if (estimated) notes.push(t('note.estimatedWithholding'));
  if (benefits > 0) notes.push(t('note.progression', { amount: Math.round(benefits) }));

  // ---- Kişinin kendi ödediği sağlık sigortası (öğrenci / PKV / gönüllü) → Vorsorge
  for (const o of owners) {
    const per = persons[o];
    const monthly = E(ownInsuranceMonthlyCents(per, year, p));
    if (monthly <= 0 || kvDeducted[o]) continue;
    const n = per.insurance === 'student' ? activeMonths(per.insuranceSince, per.student.until, year) : activeMonths(per.insuranceSince, undefined, year);
    vorsorge += monthly * n;
  }

  // ---- Werbungskosten: kişi başı (her çalışanın kendi Pauschbetrag'ı var)
  const tieredKm = (km: number) => p.commuteFirst20PerKm * Math.min(km, 20) + p.commutePerKm * Math.max(0, km - 20);
  const wkItems: { label: string; amount: number }[] = [];
  let wkActualTotal = 0, wkPauschTotal = 0, wkUsedTotal = 0, empEink = 0;
  for (const o of owners) {
    const g = empGross[o] ?? 0;
    const own: { label: string; amount: number }[] = regular
      .filter((i) => i.owner === o && i.assignment === 'employment' && i.deductible > 0)
      .map((i) => ({ label: i.label, amount: r2(i.deductible) }));
    const legacyHome = o === 'self' ? profile.homeofficeDays : 0;
    const home = Math.min((hasPattern[o] ? homeDays[o] ?? 0 : legacyHome) * p.homeofficePerDay, p.homeofficeMax);
    const commute = hasPattern[o]
      ? (commutes[o] ?? []).reduce((a, c) => a + c.days * tieredKm(c.km), 0)
      : o === 'self' ? profile.commuteDays * tieredKm(profile.commuteKm) : 0;
    const suffix = owners.length > 1 ? (o === 'self' ? '' : ' (partner)') : '';
    if (home > 0) own.push({ label: `Homeoffice${suffix}`, amount: r2(home) });
    if (commute > 0) own.push({ label: `Fahrtkosten${suffix}`, amount: r2(commute) });
    const studyCost = sum(items.filter((i) => i.owner === o && i.category === 'study_fees'), (i) => i.amount);
    if (persons[o].student.kind === 'zweitstudium' && studyCost > 0) own.push({ label: `Zweitstudium${suffix}`, amount: r2(studyCost) });
    const actual = own.reduce((a, i) => a + i.amount, 0);
    const pausch = g > 0 ? p.werbungskostenPauschale : 0;
    const used = Math.max(actual, pausch);
    wkItems.push(...own);
    wkActualTotal += actual; wkPauschTotal += pausch; wkUsedTotal += used;
    empEink += g > 0 ? g - used : -actual;
  }

  // ---- İşletme
  const bizExpenses = sum(regular.filter((i) => i.assignment === 'business'), (i) => i.deductible);
  const bizProfit = businessRevenue - bizExpenses;
  const gewerbeSeen = hebesatz !== undefined;

  // ---- Zarar mahsubu
  const total = empEink + bizProfit;
  const verlustausgleich = bizProfit < 0 ? Math.min(-bizProfit, Math.max(0, empEink)) : 0;
  const verlustvortrag = total < 0 ? -total : 0;
  const gesamt = Math.max(0, total);
  if (verlustvortrag > 0) notes.push(t('note.verlustvortrag', { amount: Math.round(verlustvortrag) }));

  // ---- Sonderausgaben, çocuklar
  const donations = sum(regular.filter((i) => i.category === 'donation'), (i) => i.amount);
  const studiumRaw = owners.reduce((a, o) => a + (persons[o].student.kind === 'erststudium'
    ? Math.min(sum(items.filter((i) => i.owner === o && i.category === 'study_fees'), (i) => i.amount), p.erststudiumMax) : 0), 0);
  const studyCostAll = sum(items.filter((i) => i.category === 'study_fees'), (i) => i.amount);
  const pausch = p.sonderausgabenPauschale * owners.length;
  const childMonths = profile.children.reduce((a, c) => {
    if (c.birthYear > year) return a;
    if (c.birthYear < year) return a + 12;
    return a + (12 - ((c.birthMonth ?? 1) - 1));
  }, 0);
  const kinder = profile.children.filter((c) => c.birthYear <= year).length;
  const freibetrag = (joint ? p.kinderfreibetragTotal : p.kinderfreibetragTotal / 2) * (childMonths / 12);
  const kindergeld = childMonths * p.kindergeldMonthly * (joint ? 1 : 0.5);
  const entl = !joint && !splitting && kinder > 0 && persons[owners[0]].taxClassSingle === 2 ? p.entlastungAlleinerziehende : 0;
  const erm35a = Math.min(sum(regular.filter((i) => i.category === 'household_services'), (i) => i.amount) * 0.2, 4000);

  // Kilise vergisi payı: ortak beyanda üyelerin gelir payı kadar (yaklaşık).
  const churchShare = (() => {
    if (owners.length === 1) return persons[owners[0]].churchMember ? 1 : 0;
    const tot = owners.reduce((a, o) => a + Math.max(0, empGross[o] ?? 0), 0);
    if (tot <= 0) return owners.filter((o) => persons[o].churchMember).length / owners.length;
    return owners.reduce((a, o) => a + (persons[o].churchMember ? Math.max(0, empGross[o] ?? 0) / tot : 0), 0);
  })();
  const state = profile.state;

  // Progressionsvorbehalt (§32b): Lohnersatzleistungen oranı yükseltir.
  const taxWithProgression = (zvE: number) => {
    if (zvE <= 0) return 0;
    if (benefits <= 0) return incomeTax(zvE, p, splitting);
    const x = zvE + benefits;
    const rate = incomeTax(x, p, splitting) / x;
    return Math.floor(zvE * rate);
  };

  const pass = (churchDeduct: number) => {
    const sonstige = donations + churchDeduct;
    const studium = Math.min(studiumRaw, Math.max(0, gesamt - vorsorge - sonstige));
    const saOther = Math.max(sonstige + studium, pausch);
    const zvE = Math.max(0, Math.floor(gesamt - vorsorge - saOther - entl));
    const estWithout = taxWithProgression(zvE);
    const estWith = kinder > 0 ? taxWithProgression(Math.max(0, zvE - freibetrag)) : estWithout;
    const useFrei = kinder > 0 && estWithout - estWith > kindergeld;
    const estTariff = useFrei ? estWith : estWithout;
    const tt = gewerbeSeen && bizProfit > 0 ? tradeTax(bizProfit, hebesatz as number, p) : { gewSt: 0, messbetrag: 0, anrechnung: 0 };
    const anrechnung = Math.min(tt.anrechnung, estTariff);
    const erm = Math.min(erm35a, Math.max(0, estTariff - anrechnung));
    const surchargeBase = Math.max(0, estWith - anrechnung - erm);
    const sol = soli(surchargeBase, p, splitting);
    const kist = Math.floor(churchTax(surchargeBase, state, p) * churchShare);
    return { studium, saOther, zvE, estTariff, useFrei, tt, anrechnung, erm, sol, kist };
  };
  const first = pass(0);
  const f = pass(churchShare > 0 ? first.kist : 0);

  // ---- Abgeltungsteuer (UG kâr payı)
  const sparer = p.sparerPauschbetrag * owners.length;
  const divTaxable = Math.max(0, dividends - sparer);
  const abTax = Math.floor(divTaxable * p.abgeltungRate);
  const abSoli = Math.floor(abTax * p.soli.rate);
  const abChurch = Math.floor(churchTax(abTax, state, p) * churchShare);
  if (dividends > 0 && churchShare > 0) notes.push(t('note.abgeltungSimplified'));

  if (studiumRaw > 0 || (studyCostAll > 0 && owners.some((o) => persons[o].student.kind === 'erststudium'))) {
    notes.push(t('note.erststudiumNoCarry'));
    const lost = studiumRaw - f.studium;
    if (f.estTariff === 0) notes.push(t('note.erststudiumNoEffect'));
    else if (lost > 0.5) notes.push(t('note.erststudiumPartLost', { lost: Math.round(lost) }));
  }

  const estFinal = f.estTariff - f.anrechnung - f.erm + (f.useFrei ? kindergeld : 0);
  const totalTax = estFinal + f.sol + f.kist + abTax + abSoli + abChurch;
  const marginal = marginalRate(f.zvE, p, splitting);
  if (bizProfit > 0) {
    const extra = (estFinal + f.sol + f.kist + f.tt.gewSt) / 12;
    notes.push(t('note.vorauszahlung', { monthly: Math.round(extra) }));
  }

  return {
    year, paramsExact: exact, scope,
    social: { total: r2(socialTotal), bySource },
    einkuenfte: { employment: r2(empEink), business: r2(bizProfit), capitalSeparate: r2(dividends) },
    werbungskosten: { actual: r2(wkActualTotal), pauschale: wkPauschTotal, used: r2(wkUsedTotal), items: wkItems },
    businessExpenses: r2(bizExpenses),
    verlustausgleich: r2(verlustausgleich),
    sonderausgaben: {
      vorsorge: r2(vorsorge), studium: r2(f.studium), church: churchShare > 0 ? f.kist : 0,
      pauschale: pausch, total: r2(vorsorge + f.saOther),
    },
    verlustvortrag: r2(verlustvortrag),
    zvE: f.zvE, splitting,
    progression: { benefits: r2(benefits), rate: benefits > 0 && f.zvE > 0 ? f.estTariff / f.zvE : 0 },
    est: f.estTariff, soli: f.sol, kirchensteuer: f.kist, ermaessigung35a: r2(f.erm),
    gewerbe: { gewSt: f.tt.gewSt, anrechnung: f.anrechnung },
    abgeltung: { tax: abTax, soli: abSoli, church: abChurch },
    totalTax: r2(totalTax),
    withheld: { lohnsteuer: r2(withheld), estimated, bySource: withheldBySource },
    refund: r2(withheld - totalTax),
    marginalRate: marginal,
    notes,
  };
}
