import { t } from '../i18n';
import { activeMonths, deductibleYearly, incomeYearly, yearlyAmount } from './annualize';
import { deductibleCents } from './deductions';
import { getParams } from './params';
import { estimateNet } from './netGross';
import { churchTax, soli } from './surcharges';
import { incomeTax, marginalRate } from './tariff';
import { tradeTax } from './tradeTax';
import type { Assignment, ExpenseCategory, KnownDeductions, TaxInput } from './types';

export interface TaxResult {
  year: number;
  paramsExact: boolean;
  social: { total: number; bySource: Record<string, number> };
  einkuenfte: { employment: number; business: number; capitalSeparate: number };
  werbungskosten: { actual: number; pauschale: number; used: number; items: { label: string; amount: number }[] };
  businessExpenses: number;
  verlustausgleich: number;
  sonderausgaben: { vorsorge: number; studium: number; church: number; pauschale: number; total: number };
  verlustvortrag: number;
  zvE: number;
  splitting: boolean;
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

interface Item { label: string; amount: number; deductible: number; assignment: Assignment; category: ExpenseCategory }

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Aylık bilinen kesintileri, kaynak yıl içinde `months` ay aktifse orantılar (estimateNet ×12 ile yıllaştırır). */
function scaleKnown(k: KnownDeductions | undefined, months: number): KnownDeductions | undefined {
  if (!k) return undefined;
  const f = (v: number | undefined) => (v === undefined ? undefined : Math.round((v * months) / 12));
  return { kvPvMonthlyCents: f(k.kvPvMonthlyCents), rvAvMonthlyCents: f(k.rvAvMonthlyCents), taxMonthlyCents: f(k.taxMonthlyCents) };
}
const E = (c: number) => c / 100;

export function computeTax(input: TaxInput): TaxResult {
  const { profile, incomes, recurring, transactions } = input;
  const year = profile.taxYear;
  const { params: p, exact } = getParams(year);
  const married = profile.maritalStatus === 'married';
  const splitting = married;
  const notes: string[] = [t('note.estimate')];
  if (!exact) notes.push(t('note.paramsFallback', { year: p.year }));
  if (profile.healthInsurance === 'pkv') notes.push(t('note.pkv'));

  // ---- Gider kalemleri (sabit + tekil harcamalar; Klarna mutabakatı ve eşleşmişler hariç)
  const items: Item[] = recurring.map((r) => ({
    label: r.label, amount: E(yearlyAmount(r, year)), deductible: E(deductibleYearly(r, year)),
    assignment: r.assignment, category: r.category,
  }));
  for (const x of transactions) {
    if (x.date.slice(0, 4) !== String(year) || x.isKlarnaSettlement || x.matchedRecurringId) continue;
    items.push({
      label: x.label, amount: E(x.amountCents),
      deductible: E(deductibleCents(x.amountCents, x.assignment, x.businessSharePct)),
      assignment: x.assignment, category: x.category,
    });
  }
  const sum = (xs: Item[], f: (i: Item) => number) => xs.reduce((a, i) => a + f(i), 0);
  const studyCost = sum(items.filter((i) => i.category === 'study_fees'), (i) => i.amount);
  const regular = items.filter((i) => i.category !== 'study_fees');

  // ---- Gelirler, sosyal sigorta, kesilen vergi
  let empGross = 0, businessRevenue = 0, dividends = 0, socialTotal = 0;
  let withheld = 0, estimated = false;
  let hebesatz: number | undefined;
  const bySource: Record<string, number> = {};
  const withheldBySource: Record<string, number> = {};
  let vorsorge = 0;
  let homeDays = 0, hasPattern = false;
  const commutes: { days: number; km: number }[] = [];
  const vorsorgeOf = (s: { rv: number; kv: number; pv: number }) => s.rv + s.kv * 0.96 + s.pv;
  const withholdingOn = (lst: number) =>
    lst + soli(lst, p, false) + (profile.churchMember ? churchTax(lst, profile.state, p) : 0);

  for (const inc of incomes) {
    const gross = E(incomeYearly(inc, year));
    if (inc.kind === 'business') {
      businessRevenue += gross;
      if (inc.business?.type === 'gewerbe' && hebesatz === undefined) hebesatz = inc.business.hebesatzPct;
      continue;
    }
    if (inc.kind === 'ug_dividend') { dividends += gross; continue; }
    if (inc.kind === 'minijob') continue; // çalışan için vergisiz
    empGross += gross;
    const months = activeMonths(inc.startDate, inc.endDate, year);
    const estKind = inc.kind === 'ug_salary' && inc.ugSalarySocialInsured ? 'employment' : inc.kind;
    const e = estimateNet(gross, estKind, profile, p, scaleKnown(inc.deductions, months));
    bySource[inc.id] = e.social;
    socialTotal += e.social;
    vorsorge += vorsorgeOf(e);
    let w: number;
    if (inc.deductions?.taxMonthlyCents !== undefined) w = e.tax; // bordrodan bilinen toplam kesinti
    else if (inc.withheldLohnsteuerYTDCents !== undefined) w = withholdingOn(E(inc.withheldLohnsteuerYTDCents));
    else if (gross > 0 && months > 0) { estimated = true; w = e.tax; }
    else w = 0;
    withheld += w;
    withheldBySource[inc.id] = w;
    if (inc.workPattern && months > 0 && inc.kind !== 'ug_salary') {
      const weeks = (inc.workPattern.weeksPerYear * months) / 12;
      homeDays += inc.workPattern.homeDaysPerWeek * weeks;
      commutes.push({ days: inc.workPattern.officeDaysPerWeek * weeks, km: inc.workPattern.commuteKm });
      hasPattern = true;
    }
  }

  // ---- Eş
  let spouseEink = 0;
  if (married && profile.spouse?.employed) {
    const sg = E(profile.spouse.grossYearlyCents);
    const ss = estimateNet(sg, 'employment', { ...profile, churchMember: profile.spouse.churchMember }, p);
    spouseEink = Math.max(0, sg - p.werbungskostenPauschale);
    socialTotal += ss.social;
    vorsorge += vorsorgeOf(ss);
    if (profile.spouse.withheldLohnsteuerCents > 0) {
      withheld += withholdingOn(E(profile.spouse.withheldLohnsteuerCents));
    } else if (sg > 0) {
      estimated = true;
      withheld += ss.tax;
    }
  }
  if (married && estimated) notes.push(t('note.marriedWithholding'));
  if (estimated) notes.push(t('note.estimatedWithholding'));

  // ---- Werbungskosten (çalışan)
  const tieredKm = (km: number) => p.commuteFirst20PerKm * Math.min(km, 20) + p.commutePerKm * Math.max(0, km - 20);
  const homeoffice = Math.min((hasPattern ? homeDays : profile.homeofficeDays) * p.homeofficePerDay, p.homeofficeMax);
  const commute = hasPattern
    ? commutes.reduce((a, c) => a + c.days * tieredKm(c.km), 0)
    : profile.commuteDays * tieredKm(profile.commuteKm);
  const wkItems: { label: string; amount: number }[] = regular
    .filter((i) => i.assignment === 'employment' && i.deductible > 0)
    .map((i) => ({ label: i.label, amount: r2(i.deductible) }));
  if (homeoffice > 0) wkItems.push({ label: 'Homeoffice', amount: r2(homeoffice) });
  if (commute > 0) wkItems.push({ label: 'Fahrtkosten', amount: r2(commute) });
  if (profile.student.kind === 'zweitstudium' && studyCost > 0) wkItems.push({ label: 'Zweitstudium', amount: r2(studyCost) });
  const wkActual = wkItems.reduce((a, i) => a + i.amount, 0);
  const wkPauschale = empGross > 0 ? p.werbungskostenPauschale : 0;
  const wkUsed = Math.max(wkActual, wkPauschale);
  const empEink = empGross > 0 ? empGross - wkUsed : -wkActual;

  // ---- İşletme
  const bizExpenses = sum(regular.filter((i) => i.assignment === 'business'), (i) => i.deductible);
  const bizProfit = businessRevenue - bizExpenses;
  const gewerbeSeen = hebesatz !== undefined;

  // ---- Zarar mahsubu
  const other = empEink + spouseEink;
  const total = other + bizProfit;
  const verlustausgleich = bizProfit < 0 ? Math.min(-bizProfit, Math.max(0, other)) : 0;
  const verlustvortrag = total < 0 ? -total : 0;
  const gesamt = Math.max(0, total);
  if (verlustvortrag > 0) notes.push(t('note.verlustvortrag', { amount: Math.round(verlustvortrag) }));

  // ---- Sonderausgaben (kilise vergisi için iki geçiş)
  const donations = sum(regular.filter((i) => i.category === 'donation'), (i) => i.amount);
  const studiumRaw = profile.student.kind === 'erststudium' ? Math.min(studyCost, p.erststudiumMax) : 0;
  const pausch = p.sonderausgabenPauschale * (married ? 2 : 1);
  const kinder = profile.children.length;
  const freibetrag = (married ? p.kinderfreibetragTotal : p.kinderfreibetragTotal / 2) * kinder;
  const kindergeld = kinder * 12 * p.kindergeldMonthly;

  const erm35a = Math.min(
    sum(regular.filter((i) => i.category === 'household_services'), (i) => i.amount) * 0.2, 4000);

  const pass = (churchDeduct: number) => {
    const sonstige = donations + churchDeduct;
    const studium = Math.min(studiumRaw, Math.max(0, gesamt - vorsorge - sonstige));
    const saOther = Math.max(sonstige + studium, pausch);
    const zvE = Math.max(0, Math.floor(gesamt - vorsorge - saOther));
    const estWithout = incomeTax(zvE, p, splitting);
    const estWith = kinder > 0 ? incomeTax(Math.max(0, zvE - freibetrag), p, splitting) : estWithout;
    const useFrei = kinder > 0 && estWithout - estWith > kindergeld;
    const estTariff = useFrei ? estWith : estWithout;
    const tt = gewerbeSeen && bizProfit > 0 ? tradeTax(bizProfit, hebesatz as number, p) : { gewSt: 0, messbetrag: 0, anrechnung: 0 };
    const anrechnung = Math.min(tt.anrechnung, estTariff);
    const erm = Math.min(erm35a, Math.max(0, estTariff - anrechnung));
    const surchargeBase = Math.max(0, estWith - anrechnung - erm);
    const sol = soli(surchargeBase, p, splitting);
    const kist = profile.churchMember ? churchTax(surchargeBase, profile.state, p) : 0;
    return { studium, saOther, zvE, estTariff, useFrei, tt, anrechnung, erm, sol, kist };
  };
  const first = pass(0);
  const f = pass(profile.churchMember ? first.kist : 0);

  // ---- Abgeltungsteuer (UG kâr payı)
  const sparer = p.sparerPauschbetrag * (married ? 2 : 1);
  const divTaxable = Math.max(0, dividends - sparer);
  const abTax = Math.floor(divTaxable * p.abgeltungRate);
  const abSoli = Math.floor(abTax * p.soli.rate);
  const abChurch = profile.churchMember ? churchTax(abTax, profile.state, p) : 0;
  if (dividends > 0 && profile.churchMember) notes.push(t('note.abgeltungSimplified'));

  // ---- Studium notları
  if (profile.student.kind === 'erststudium' && studyCost > 0) {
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
    year, paramsExact: exact,
    social: { total: r2(socialTotal), bySource },
    einkuenfte: { employment: r2(empEink + spouseEink), business: r2(bizProfit), capitalSeparate: r2(dividends) },
    werbungskosten: { actual: r2(wkActual), pauschale: wkPauschale, used: r2(wkUsed), items: wkItems },
    businessExpenses: r2(bizExpenses),
    verlustausgleich: r2(verlustausgleich),
    sonderausgaben: {
      vorsorge: r2(vorsorge), studium: r2(f.studium), church: profile.churchMember ? f.kist : 0,
      pauschale: pausch, total: r2(vorsorge + f.saOther),
    },
    verlustvortrag: r2(verlustvortrag),
    zvE: f.zvE, splitting,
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
