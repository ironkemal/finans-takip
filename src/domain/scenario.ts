import { effectiveIncome, insertChange, lastDayOf, resolveChange, resolveIncomeFull, snapshotChange, expenseAmountAt } from './changes';
import { baseGrossMonthlyCents } from './incomeMonth';
import { addMonths } from './months';
import { getParams } from './params';
import type { IncomeChange, IncomeSource, Profile, RecurringExpense, ScenarioItem } from './types';

/**
 * Planla senaryolarını gelir/gider listesine uygular. Aynı fonksiyon "Gerçek yap" ile kalıcı
 * kayda da kullanılır; böylece denediğin ile kaydettiğin birebir aynı hesaplanır.
 */
export interface Applied {
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  /** Senaryonun eklediği ya da değiştirdiği kayıtların id'leri (bütçede "senaryo" etiketi). */
  affected: string[];
}

export const scenarioOp = (s: ScenarioItem) => s.op ?? 'add';
export const scenarioRecordId = (s: ScenarioItem) => `sc:${s.id}`;

function endBefore(endDate: string | undefined, startYm: string): string {
  const cut = lastDayOf(addMonths(startYm, -1));
  return endDate && endDate < cut ? endDate : cut;
}

export function applyScenarioItem(incomes: IncomeSource[], recurring: RecurringExpense[], s: ScenarioItem, profile: Profile): Applied {
  const op = scenarioOp(s);
  const startDate = `${s.start}-01`;
  const endDate = s.end ? lastDayOf(s.end) : undefined;

  if (op === 'add') {
    if (s.type === 'expense') {
      const e: RecurringExpense = {
        id: scenarioRecordId(s), label: s.label, amountCents: s.monthlyCents, interval: 'monthly', startDate, endDate,
        category: 'other', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse', owner: s.owner,
      };
      return { incomes, recurring: [...recurring, e], affected: [e.id] };
    }
    const kind = s.incomeKind ?? 'other';
    let inc: IncomeSource = {
      id: scenarioRecordId(s), kind, label: s.label, owner: s.owner, startDate, endDate,
      entry: { basis: kind === 'other' || kind === 'benefit' ? 'net' : (s.basis ?? 'net'), period: 'monthly', amountCents: s.monthlyCents },
    };
    if (kind !== 'other' && kind !== 'benefit') inc = resolveIncomeFull(inc, profile, getParams(Number(s.start.slice(0, 4))).params, s.start);
    return { incomes: [...incomes, inc], recurring, affected: [inc.id] };
  }

  if (s.type === 'expense') {
    const next = recurring.map((e) => {
      if (e.id !== s.refId) return e;
      if (op === 'remove') return { ...e, endDate: endBefore(e.endDate, s.start) };
      let changes = e.changes;
      if (s.end) changes = insertChange(changes, { from: addMonths(s.end, 1), amountCents: expenseAmountAt(e, addMonths(s.end, 1)) });
      changes = insertChange(changes, { from: s.start, amountCents: s.monthlyCents });
      return { ...e, changes };
    });
    return { incomes, recurring: next, affected: s.refId ? [s.refId] : [] };
  }

  const next = incomes.map((inc) => {
    if (inc.id !== s.refId) return inc;
    if (op === 'remove') return { ...inc, endDate: endBefore(inc.endDate, s.start) };
    if (!s.incomeChange) return inc;
    let changes = inc.changes;
    if (s.end) {
      const back = addMonths(s.end, 1);
      changes = insertChange(changes, snapshotChange(inc, back, baseGrossMonthlyCents(effectiveIncome(inc, back))));
    }
    const ch: IncomeChange = resolveChange(inc, { ...s.incomeChange, from: s.start }, profile);
    changes = insertChange(changes, ch);
    return { ...inc, changes };
  });
  return { incomes: next, recurring, affected: s.refId ? [s.refId] : [] };
}

/** Aktif senaryoların hepsini sırayla uygular. */
export function applyScenario(incomes: IncomeSource[], recurring: RecurringExpense[], items: ScenarioItem[], profile: Profile): Applied {
  let acc: Applied = { incomes, recurring, affected: [] };
  for (const s of items) {
    if (!s.active) continue;
    const r = applyScenarioItem(acc.incomes, acc.recurring, s, profile);
    acc = { incomes: r.incomes, recurring: r.recurring, affected: [...acc.affected, ...r.affected] };
  }
  return acc;
}
