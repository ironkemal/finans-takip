import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { newId } from '../../src/db/id';
import { budgetRange } from '../../src/domain/budget';
import { todayIso } from '../../src/domain/dates';
import { fmt, fmtRound, type Cents } from '../../src/domain/money';
import { addMonths } from '../../src/domain/months';
import type { ScenarioItem } from '../../src/domain/types';
import { t } from '../../src/i18n';
import { useBudgetInput, useTaxInput } from '../../src/state/useTaxInput';
import { monthLabel, monthShort } from '../../src/ui/budgetUi';
import { Banner, Button, Card, Chips, Collapsible, Field, FieldLabel, MoneyField, MoneyText, Row, Screen, ToggleRow, Txt } from '../../src/ui/kit';
import { space, useTheme } from '../../src/ui/theme';

const HORIZON = 12;

export default function Plan() {
  const c = useTheme();
  const base = useBudgetInput(false);
  const withSc = useBudgetInput(true);
  const scenario = useTaxInput((s) => s.scenario);
  const upsert = useTaxInput((s) => s.upsertScenario);
  const del = useTaxInput((s) => s.deleteScenario);
  const upsertRecurring = useTaxInput((s) => s.upsertRecurring);
  const upsertIncome = useTaxInput((s) => s.upsertIncome);
  const today = todayIso().slice(0, 7);
  const monthOpts = Array.from({ length: 18 }, (_, i) => addMonths(today, i)).map((m) => ({ value: m, label: `${monthShort(m)} ${m.slice(2, 4)}` }));

  const a = useMemo(() => (base ? budgetRange(base, today, HORIZON, today) : []), [base, today]);
  const b = useMemo(() => (withSc ? budgetRange(withSc, today, HORIZON, today) : []), [withSc, today]);
  const sumA = a.reduce((x, m) => x + m.saved, 0);
  const sumB = b.reduce((x, m) => x + m.saved, 0);

  const [type, setType] = useState<ScenarioItem['type']>('expense');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState<Cents | undefined>();
  const [start, setStart] = useState(addMonths(today, 1));
  const [end, setEnd] = useState<string | undefined>();
  const valid = label.trim() !== '' && amount !== undefined && amount > 0;

  const add = () => {
    if (!valid || amount === undefined) return;
    upsert({ id: newId(), label: label.trim(), type, monthlyCents: amount, start, end, active: true });
    setLabel(''); setAmount(undefined);
  };
  const makeReal = (s: ScenarioItem) => {
    const startDate = `${s.start}-01`;
    const endDate = s.end ? `${s.end}-28` : undefined;
    if (s.type === 'expense') {
      upsertRecurring({ id: newId(), label: s.label, amountCents: s.monthlyCents, interval: 'monthly', startDate, endDate,
        category: 'other', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' });
    } else {
      upsertIncome({ id: newId(), kind: 'other', label: s.label, startDate, endDate,
        entry: { basis: 'net', period: 'monthly', amountCents: s.monthlyCents }, netMonthlyCents: s.monthlyCents });
    }
    del(s.id);
    Alert.alert(t('plan.makeRealDone'));
  };

  if (!base) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;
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
        <Chips options={[{ value: 'income' as const, label: t('plan.type.income') }, { value: 'expense' as const, label: t('plan.type.expense') }]}
          value={type} onChange={setType} />
        <Field label={t('plan.label')} value={label} onChangeText={setLabel} placeholder={t('plan.labelPh')} />
        <MoneyField key={`sc-${scenario.length}`} label={t('plan.amount')} cents={amount} onChange={setAmount} />
        <FieldLabel label={t('plan.start')} />
        <Chips options={monthOpts.slice(0, 12)} value={start} onChange={setStart} />
        <Collapsible title={t('plan.end')}>
          <Chips options={[{ value: '', label: '—' }, ...monthOpts.filter((m) => m.value >= start)]} value={end ?? ''}
            onChange={(v) => setEnd(v === '' ? undefined : v)} />
        </Collapsible>
        <Button title={t('common.add')} onPress={add} disabled={!valid} />
      </Card>

      {scenario.length === 0 ? <Txt variant="muted">{t('plan.none')}</Txt> : null}
      {scenario.map((s) => (
        <Card key={s.id}>
          <Row left={<Txt variant="h2">{s.label}</Txt>} right={<Txt style={{ fontWeight: '700' }} color={s.type === 'income' ? c.good : c.bad}>
            {s.type === 'income' ? '+' : '−'}{fmt(s.monthlyCents)}{t('common.perMonth')}</Txt>} />
          <Txt variant="muted">{monthLabel(s.start)}{s.end ? ` – ${monthLabel(s.end)}` : ' →'}</Txt>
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
      <Banner tone="info" text={`${t('plan.lifeTitle')}: ${t('plan.lifeBody')}`} />
    </Screen>
  );
}
