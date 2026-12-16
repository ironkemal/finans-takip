import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { newId } from '../../src/db/id';
import { budgetRange } from '../../src/domain/budget';
import { effectiveIncome, expenseAmountAt } from '../../src/domain/changes';
import { todayIso } from '../../src/domain/dates';
import { incomeInMonth } from '../../src/domain/incomeMonth';
import { fmt, fmtRound, type Cents } from '../../src/domain/money';
import { addMonths } from '../../src/domain/months';
import { getParams } from '../../src/domain/params';
import { applyScenarioItem, scenarioOp } from '../../src/domain/scenario';
import type { IncomeKind, IncomeSource, Owner, RecurringExpense, ScenarioItem } from '../../src/domain/types';
import { t } from '../../src/i18n';
import type { TrKey } from '../../src/i18n/tr';
import { useBudgetInput, useTaxInput } from '../../src/state/useTaxInput';
import { MonthField, monthLabel, monthShort } from '../../src/ui/budgetUi';
import { Banner, Button, Card, Chips, Field, FieldLabel, MoneyField, MoneyText, NumberField, Row, Screen, ToggleRow, Txt } from '../../src/ui/kit';
import { space, useTheme } from '../../src/ui/theme';

const HORIZON = 12;
const ADD_KINDS: IncomeKind[] = ['employment', 'werkstudent', 'minijob', 'other'];
type Op = NonNullable<ScenarioItem['op']>;

export default function Plan() {
  const c = useTheme();
  const base = useBudgetInput(false);
  const withSc = useBudgetInput(true);
  const profile = useTaxInput((s) => s.profile);
  const incomes = useTaxInput((s) => s.incomes);
  const recurring = useTaxInput((s) => s.recurring);
  const scenario = useTaxInput((s) => s.scenario);
  const upsert = useTaxInput((s) => s.upsertScenario);
  const del = useTaxInput((s) => s.deleteScenario);
  const upsertRecurring = useTaxInput((s) => s.upsertRecurring);
  const upsertIncome = useTaxInput((s) => s.upsertIncome);
  const today = todayIso().slice(0, 7);

  const a = useMemo(() => (base ? budgetRange(base, today, HORIZON, today) : []), [base, today]);
  const b = useMemo(() => (withSc ? budgetRange(withSc, today, HORIZON, today) : []), [withSc, today]);
  const sumA = a.reduce((x, m) => x + m.saved, 0);
  const sumB = b.reduce((x, m) => x + m.saved, 0);

  // ---- Form: kimde → gelir/gider → ekle/değiştir/kaldır → hangisi → tutar → aylar
  const [owner, setOwner] = useState<Owner>('self');
  const [type, setType] = useState<ScenarioItem['type']>('income');
  const [op, setOp] = useState<Op>('change');
  const [refId, setRefId] = useState<string | undefined>();
  const [kind, setKind] = useState<IncomeKind>('employment');
  const [basis, setBasis] = useState<'gross' | 'net'>('gross');
  const [amount, setAmount] = useState<Cents | undefined>();
  const [rate, setRate] = useState<Cents | undefined>();
  const [hours, setHours] = useState(20);
  const [label, setLabel] = useState('');
  const [start, setStart] = useState(addMonths(today, 1));
  const [hasEnd, setHasEnd] = useState(false);
  const [end, setEnd] = useState(addMonths(today, 6));

  const mine = (o: Owner | undefined) => (o ?? 'self') === owner;
  const targets: (IncomeSource | RecurringExpense)[] = type === 'income'
    ? incomes.filter((i) => mine(i.owner) && (!i.endDate || i.endDate.slice(0, 7) >= today))
    : recurring.filter((e) => mine(e.owner) && (!e.endDate || e.endDate.slice(0, 7) >= today));
  const target = op !== 'add' ? targets.find((x) => x.id === refId) : undefined;
  const targetInc = type === 'income' ? (target as IncomeSource | undefined) : undefined;
  const hourlyTarget = targetInc ? effectiveIncome(targetInc, start).hourlyRateCents !== undefined : false;

  const reset = (fn: () => void) => { fn(); setRefId(undefined); setAmount(undefined); setRate(undefined); };

  const draft: ScenarioItem | null = (() => {
    const common = { id: 'draft', active: true, owner, type, op, start, end: hasEnd && op !== 'remove' ? end : undefined };
    if (op === 'add') {
      if (!amount || amount <= 0) return null;
      const lbl = label.trim() || (type === 'income' ? t(`inc.kind.${kind}` as TrKey) : '');
      if (!lbl) return null;
      return { ...common, label: lbl, monthlyCents: amount, incomeKind: type === 'income' ? kind : undefined,
        basis: type === 'income' && kind !== 'other' ? basis : 'net' };
    }
    if (!target) return null;
    const auto = t(op === 'remove' ? 'plan.autoLabel.remove' : 'plan.autoLabel.change', { label: target.label });
    const lbl = label.trim() || auto;
    if (op === 'remove') return { ...common, label: lbl, refId: target.id, monthlyCents: 0 };
    if (type === 'expense') return amount && amount > 0 ? { ...common, label: lbl, refId: target.id, monthlyCents: amount } : null;
    if (hourlyTarget) {
      return rate && rate > 0 ? { ...common, label: lbl, refId: target.id, monthlyCents: 0, incomeChange: { hourlyRateCents: rate, weeklyHours: hours } } : null;
    }
    return amount && amount > 0 ? { ...common, label: lbl, refId: target.id, monthlyCents: 0,
      incomeChange: { entry: { basis: targetInc?.kind === 'business' ? 'gross' : basis, period: 'monthly', amountCents: amount } } } : null;
  })();

  // Önizleme: değişiklikten sonra o kalemin aylık neti/tutarı.
  const preview = useMemo(() => {
    if (!draft || !profile || draft.op === 'remove') return null;
    const p = getParams(Number(start.slice(0, 4))).params;
    const res = applyScenarioItem(incomes, recurring, draft, profile);
    if (draft.type === 'income') {
      const id = draft.op === 'add' ? `sc:${draft.id}` : draft.refId;
      const after = res.incomes.find((i) => i.id === id);
      const before = incomes.find((i) => i.id === id);
      const fa = after ? incomeInMonth(after, start, profile, p) : null;
      const fb = before ? incomeInMonth(before, start, profile, p) : null;
      return fa ? { after: fa.netCents, before: fb?.netCents } : null;
    }
    return null;
  }, [draft, profile, incomes, recurring, start]);

  const currentText = (() => {
    if (!target || !profile) return null;
    if (type === 'expense') return fmt(expenseAmountAt(target as RecurringExpense, start));
    const f = incomeInMonth(target as IncomeSource, start, profile, getParams(Number(start.slice(0, 4))).params);
    return f ? `${fmt(f.netCents)} net` : null;
  })();

  const add = () => {
    if (!draft) return;
    upsert({ ...draft, id: newId() });
    setAmount(undefined); setRate(undefined); setLabel('');
  };

  const makeReal = (s: ScenarioItem) => {
    if (!profile) return;
    Alert.alert(t('plan.makeReal'), t('plan.makeRealConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('plan.makeReal'), onPress: () => {
        const r = applyScenarioItem(incomes, recurring, { ...s, active: true }, profile);
        for (const id of r.affected) {
          const fresh = id.startsWith('sc:') ? newId() : id;
          const inc = r.incomes.find((x) => x.id === id);
          if (inc) upsertIncome({ ...inc, id: fresh });
          const rec = r.recurring.find((x) => x.id === id);
          if (rec) upsertRecurring({ ...rec, id: fresh });
        }
        del(s.id);
        Alert.alert(t('plan.makeRealDone'));
      } },
    ]);
  };

  const describe = (s: ScenarioItem) => {
    const o = scenarioOp(s);
    const range = s.end ? t('plan.desc.range', { from: monthLabel(s.start), to: monthLabel(s.end) }) : t('plan.desc.from', { from: monthLabel(s.start) });
    if (o === 'remove') return `${t('plan.desc.remove')} · ${range}`;
    let amt = fmt(s.monthlyCents);
    if (s.incomeChange?.entry) amt = `${fmt(s.incomeChange.entry.amountCents)} ${s.incomeChange.entry.basis === 'gross' ? t('amt.basis.gross').toLowerCase() : 'net'}`;
    else if (s.incomeChange?.hourlyRateCents) amt = `${fmt(s.incomeChange.hourlyRateCents)}/saat × ${s.incomeChange.weeklyHours ?? '?'}`;
    else if (o === 'add' && s.type === 'income' && s.basis === 'gross') amt = `${amt} ${t('amt.basis.gross').toLowerCase()}`;
    return `${t(o === 'add' ? 'plan.desc.add' : 'plan.desc.change', { amount: amt })} · ${range}`;
  };

  if (!base || !profile) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;
  const hasActive = scenario.some((s) => s.active);

  return (
    <Screen>
      <Txt variant="title">{t('plan.title')}</Txt>
      <Txt variant="muted">{t('plan.body')}</Txt>

      <Card style={{ backgroundColor: c.accentSoft }}>
        <Txt variant="label">{t('plan.total12')}</Txt>
        <Row left={t('plan.now')} right={<MoneyText cents={sumA} size={22} color={sumA >= 0 ? c.good : c.bad} />} />
        {hasActive ? <Row left={t('plan.with')} right={<MoneyText cents={sumB} size={22} color={sumB >= 0 ? c.good : c.bad} />} /> : null}
        {hasActive ? <Row left={t('plan.diff')} right={<MoneyText cents={sumB - sumA} size={18} signed color={sumB >= sumA ? c.good : c.bad} />} /> : null}
      </Card>

      <Txt variant="label">{t('plan.add')}</Txt>
      <Card>
        {profile.partner ? (
          <View style={{ gap: space.sm }}>
            <FieldLabel label={t('plan.who')} />
            <Chips options={[{ value: 'self' as const, label: t('items.mine') }, { value: 'partner' as const, label: t('items.partner') }]}
              value={owner} onChange={(v) => reset(() => setOwner(v))} />
          </View>
        ) : null}
        <FieldLabel label={t('plan.what')} />
        <Chips options={[{ value: 'income' as const, label: t('plan.type.income') }, { value: 'expense' as const, label: t('plan.type.expense') }]}
          value={type} onChange={(v) => reset(() => setType(v))} />
        <FieldLabel label={t('plan.op')} />
        <Chips options={(['change', 'add', 'remove'] as const).map((v) => ({ value: v, label: t(`plan.op.${v}` as TrKey) }))}
          value={op} onChange={(v) => reset(() => setOp(v))} />

        {op !== 'add' ? (
          <View style={{ gap: space.sm }}>
            <FieldLabel label={t('plan.pick')} />
            {targets.length === 0 ? <Txt variant="muted">{t('plan.noItems')}</Txt> : (
              <Chips options={targets.map((x) => ({ value: x.id, label: x.label }))} value={refId ?? ''} onChange={(v) => { setRefId(v); setAmount(undefined); }} />
            )}
            {currentText ? <Txt variant="muted">{t('plan.current', { amount: currentText })}</Txt> : null}
          </View>
        ) : null}

        {op === 'add' && type === 'income' ? (
          <View style={{ gap: space.sm }}>
            <FieldLabel label={t('plan.kind')} />
            <Chips options={ADD_KINDS.map((k) => ({ value: k, label: t(`inc.kind.${k}` as TrKey) }))} value={kind} onChange={setKind} />
          </View>
        ) : null}

        {op !== 'remove' && (op === 'add' || target) ? (
          hourlyTarget && op === 'change' ? (
            <View style={{ gap: space.md }}>
              <MoneyField label={t('plan.newRate')} cents={rate} onChange={setRate} />
              <NumberField label={t('plan.newHours')} value={hours} onChange={setHours} suffix="saat" decimals={1} />
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              {type === 'income' && !(op === 'add' && kind === 'other') && targetInc?.kind !== 'business' ? (
                <>
                  <FieldLabel label={t('plan.basis')} />
                  <Chips options={[{ value: 'gross' as const, label: t('amt.basis.gross') }, { value: 'net' as const, label: t('amt.basis.net') }]}
                    value={basis} onChange={setBasis} />
                </>
              ) : null}
              <MoneyField key={`pl-${scenario.length}-${refId}-${op}-${type}`} cents={amount} onChange={setAmount}
                label={type === 'expense' ? t('plan.newAmount') : op === 'add' && kind === 'other' ? t('plan.newNet')
                  : basis === 'gross' ? t('plan.newGross') : t('plan.newNet')} />
            </View>
          )
        ) : null}

        {op === 'add' ? <Field label={t('plan.label')} value={label} onChangeText={setLabel} placeholder={t('plan.labelPh')} /> : null}
        <MonthField label={op === 'remove' ? t('plan.removeFrom') : t('plan.from')} value={start} onChange={setStart} />
        {op !== 'remove' ? <ToggleRow label={t('plan.until')} value={hasEnd} onChange={setHasEnd} /> : null}
        {op !== 'remove' && hasEnd ? <MonthField label={t('plan.end')} value={end < start ? start : end} onChange={setEnd} min={start} /> : null}
        {preview ? <Banner tone="info" text={t('plan.preview', { month: monthLabel(start), amount: fmt(preview.after),
          now: preview.before !== undefined ? fmt(preview.before) : '—' })} /> : null}
        <Button title={t('common.add')} onPress={add} disabled={!draft} />
      </Card>

      {scenario.length === 0 ? <Txt variant="muted">{t('plan.none')}</Txt> : null}
      {scenario.map((s) => (
        <Card key={s.id}>
          <Row left={<Txt variant="h2">{s.label}</Txt>} right={<Txt variant="muted">{s.type === 'income' ? t('plan.type.income') : t('plan.type.expense')}</Txt>} />
          <Txt variant="muted">{describe(s)}</Txt>
          <ToggleRow label={t('home.scenarioTag')} value={s.active} onChange={(v) => upsert({ ...s, active: v })} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}><Button variant="ghost" title={t('plan.makeReal')} onPress={() => makeReal(s)} /></View>
            <View style={{ flex: 1 }}><Button variant="danger" title={t('common.delete')} onPress={() => del(s.id)} /></View>
          </View>
        </Card>
      ))}

      <Txt variant="label">{t('plan.monthly')}</Txt>
      <Card>
        {a.map((m, i) => (
          <Row key={m.month} left={`${monthShort(m.month)} ${m.month.slice(2, 4)}`}
            right={<Txt>{fmtRound(m.saved)}{hasActive ? <Txt color={b[i].saved >= m.saved ? c.good : c.bad}>  →  {fmtRound(b[i].saved)}</Txt> : null}</Txt>} />
        ))}
      </Card>
      <Banner tone="info" text={t('plan.realHint')} />
      <Banner tone="info" text={`${t('plan.lifeTitle')}: ${t('plan.lifeBody')}`} />
    </Screen>
  );
}
