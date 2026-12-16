import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { budgetRange } from '../../src/domain/budget';
import { todayIso } from '../../src/domain/dates';
import { fmt } from '../../src/domain/money';
import { addMonths } from '../../src/domain/months';
import { t } from '../../src/i18n';
import { useBudgetInput, useTaxData } from '../../src/state/useTaxInput';
import { LineRow, MonthSwitch } from '../../src/ui/budgetUi';
import { Button, Card, InfoButton, MoneyText, Row, Screen, Txt } from '../../src/ui/kit';
import { categoryLabel } from '../../src/ui/options';
import { radius, space, useTheme } from '../../src/ui/theme';

export default function Home() {
  const c = useTheme();
  const input = useBudgetInput();
  const { result, advice } = useTaxData();
  const today = todayIso().slice(0, 7);
  const [month, setMonth] = useState(today);
  const b = useMemo(() => (input ? budgetRange(input, month, 1, today)[0] : null), [input, month, today]);

  if (!input || !b) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;
  const positive = b.saved >= 0;
  const out = b.fixed + b.reserve + b.variable;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <MonthSwitch value={month} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} />
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} accessibilityLabel={t('home.settings')}>
          <Txt variant="h2">⚙</Txt>
        </Pressable>
      </View>

      {input.incomes.length === 0 ? (
        <Card onPress={() => router.push('/income-form')}>
          <Txt variant="h2">{t('home.addIncomeTitle')}</Txt>
          <Txt variant="muted">{t('home.addIncomeBody')}</Txt>
          <Button title={t('wiz.s4.add')} onPress={() => router.push('/income-form')} />
        </Card>
      ) : null}

      <Card style={{ backgroundColor: c.accentSoft, alignItems: 'flex-start' }}>
        <Txt variant="label">{positive ? t('home.saved') : t('home.savedNeg')}</Txt>
        <MoneyText cents={b.saved} size={42} color={positive ? c.good : c.bad} />
        {b.savingsRate !== null && positive ? <Txt variant="muted">{t('home.rate', { pct: Math.round(b.savingsRate * 100) })}</Txt> : null}
        <Txt variant="muted">{fmt(b.income)} − {fmt(out)}</Txt>
      </Card>

      <Card>
        <Row left={<Txt variant="h2">{t('home.incomeSection')}</Txt>} right={<Txt variant="h2">{fmt(b.income)}</Txt>} />
        {b.incomeLines.map((l) => (
          <LineRow key={l.key} l={l} onPress={l.incomeId
            ? () => router.push({ pathname: '/month-actual', params: { id: l.incomeId, month: l.workMonth ?? month, paid: month } }) : undefined} />
        ))}
        {b.incomeLines.some((l) => l.incomeId) ? <Txt variant="muted">{t('home.tapActual')}</Txt> : null}
      </Card>

      <Card>
        <Row left={<Txt variant="h2">{t('home.fixedSection')}</Txt>} right={<Txt variant="h2">{fmt(b.fixed)}</Txt>} />
        {b.fixedLines.map((l) => (
          <LineRow key={l.key} l={l} sign="−" onPress={l.recurringId
            ? () => router.push({ pathname: '/expense-form', params: { id: l.recurringId } }) : undefined} />
        ))}
      </Card>

      {b.reserve > 0 ? (
        <Card>
          <Row left={<View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <Txt variant="h2">{t('home.reserveSection')}</Txt><InfoButton title={t('home.reserveSection')} text={t('home.reserveInfo')} />
          </View>} right={<Txt variant="h2">{fmt(b.reserve)}</Txt>} />
        </Card>
      ) : null}

      <Card>
        <Row left={<Txt variant="h2">{t('home.variableSection')}</Txt>} right={<Txt variant="h2">{fmt(b.variable)}</Txt>} />
        {b.variableEstimated ? <Txt variant="muted">{t('home.estimateVar')}</Txt> : null}
        {!b.variableEstimated && b.variableByCategory.length === 0 ? <Txt variant="muted">{t('home.noSpending')}</Txt> : null}
        {b.variableByCategory.map((v) => <Row key={v.category} left={categoryLabel(v.category)} right={`−${fmt(v.cents)}`} muted />)}
        {b.klarna.unexplained > 0 ? (
          <Txt variant="muted">{t('home.klarnaBody', { settlements: fmt(b.klarna.settlements), itemized: fmt(b.klarna.itemized), unexplained: fmt(b.klarna.unexplained) })}</Txt>
        ) : null}
        <Button title={t('home.addSpending')} onPress={() => router.push({ pathname: '/quick-add', params: { month } })} />
      </Card>

      {result ? (
        <Card onPress={() => router.push('/tax')}>
          <Txt variant="label">{t('home.refund')} · {result.year}</Txt>
          <MoneyText cents={Math.round(result.refund * 100)} size={24} signed color={result.refund >= 0 ? c.good : c.bad} />
          <Txt variant="muted">{result.refund >= 0 ? t('home.refundPositive') : t('home.refundNegative')}</Txt>
        </Card>
      ) : null}

      {advice.slice(0, 2).map((a) => (
        <Card key={a.id} style={{ borderRadius: radius.md }}>
          <Txt variant="h2">{a.titleTr}</Txt>
          <Txt variant="muted">{a.bodyTr}</Txt>
        </Card>
      ))}
    </Screen>
  );
}
