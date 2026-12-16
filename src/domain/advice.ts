import { t } from '../i18n';
import type { Cents } from './money';
import { DEDUCTION_RULES } from './deductions';
import { getParams } from './params';
import { computeTax, type TaxResult } from './taxEngine';
import type { ExpenseCategory, TaxInput } from './types';

export interface Advice {
  id: string;
  severity: 'info' | 'tip' | 'warn';
  titleTr: string;
  bodyTr: string;
  impactCents?: Cents;
}

const REASSIGNABLE: ExpenseCategory[] = ['software_ai', 'hardware', 'phone_internet', 'education_literature'];
const eur = (x: number) => Math.round(x).toLocaleString('de-DE');

export function advise(input: TaxInput, result: TaxResult): Advice[] {
  const out: Advice[] = [];
  const { params: p } = getParams(input.profile.taxYear);

  // 1) Özel görünen ama iş gideri olabilecek kalemler: motoru iki kez çalıştırıp farkı bul.
  for (const r of input.recurring) {
    if (r.assignment !== 'private' || !REASSIGNABLE.includes(r.category)) continue;
    const rule = DEDUCTION_RULES[r.category];
    const alt = computeTax({
      ...input,
      recurring: input.recurring.map((x) =>
        x.id === r.id ? { ...x, assignment: rule.defaultAssignment, businessSharePct: rule.sharePctDefault } : x),
    });
    const gain = alt.refund - result.refund;
    if (gain >= 1) {
      out.push({
        id: `reassign:${r.id}`, severity: 'tip',
        titleTr: t('advice.reassign.title', { label: r.label }),
        bodyTr: t('advice.reassign.body', { amount: eur(gain) }),
        impactCents: Math.round(gain * 100),
      });
    }
  }

  // 2) Werbungskosten Pauschbetrag'ın altında
  const wk = result.werbungskosten;
  if (wk.pauschale > 0 && wk.actual < wk.pauschale) {
    out.push({
      id: 'wk-below', severity: 'info',
      titleTr: t('advice.wkBelow.title'),
      bodyTr: t('advice.wkBelow.body', {
        actual: eur(wk.actual), pauschale: eur(wk.pauschale), remaining: eur(wk.pauschale - wk.actual) }),
    });
  }

  // 3) Kleinunternehmer sınırı
  for (const inc of input.incomes) {
    const b = inc.business;
    if (!b?.kleinunternehmer) continue;
    const prev = b.previousYearRevenueCents / 100;
    const expected = b.expectedRevenueYearlyCents / 100;
    if (prev > p.kleinunternehmer.prevYear || expected > p.kleinunternehmer.currentYear) {
      out.push({
        id: `klein:${inc.id}`, severity: 'warn',
        titleTr: t('advice.kleinunternehmer.title'),
        bodyTr: t('advice.kleinunternehmer.body', {
          prev: eur(prev), expected: eur(expected),
          limPrev: eur(p.kleinunternehmer.prevYear), limCur: eur(p.kleinunternehmer.currentYear) }),
      });
    }
  }

  // 4) İşletme kârı → Vorauszahlung
  if (result.einkuenfte.business > 0) {
    const without = computeTax({ ...input, incomes: input.incomes.filter((i) => i.kind !== 'business') });
    const extra = result.totalTax - without.totalTax + result.gewerbe.gewSt;
    if (extra > 0) {
      out.push({
        id: 'vorauszahlung', severity: 'tip',
        titleTr: t('advice.vorauszahlung.title'),
        bodyTr: t('advice.vorauszahlung.body', { monthly: eur(extra / 12) }),
        impactCents: Math.round(extra * 100),
      });
    }
  }

  // 5) Erststudium masrafı etkisiz
  if (input.profile.student.kind === 'erststudium' && result.est === 0 &&
      input.recurring.some((r) => r.category === 'study_fees')) {
    out.push({ id: 'erststudium', severity: 'info',
      titleTr: t('advice.erststudium.title'), bodyTr: t('advice.erststudium.body') });
  }

  return out.sort((a, b) => (b.impactCents ?? 0) - (a.impactCents ?? 0));
}
