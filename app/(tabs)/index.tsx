import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { monthlyCashflow } from '../../src/domain/cashflow';
import { fmt } from '../../src/domain/money';
import { t } from '../../src/i18n';
import { MONTHS_TR } from '../../src/i18n/months';
import { useTaxData } from '../../src/state/useTaxInput';
import { Button, Card, MoneyText, Row, Screen, Txt } from '../../src/ui/kit';
import { radius, space, useTheme } from '../../src/ui/theme';

function initialMonth(year: number): number {
  const now = new Date();
  if (now.getFullYear() === year) return now.getMonth() + 1;
  return now.getFullYear() > year ? 12 : 1;
}

function Bar({ label, cents, max, color }: { label: string; cents: number; max: number; color: string }) {
  const c = useTheme();
  const pct = max > 0 ? Math.min(100, (cents / max) * 100) : 0;
  return (
    <View style={{ gap: 4 }}>
      <Row left={label} right={fmt(cents)} muted />
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 8, backgroundColor: color, borderRadius: 4 }} />
      </View>
    </View>
  );
}

export default function Home() {
  const c = useTheme();
  const { input, result, advice } = useTaxData();
  const year = input?.profile.taxYear ?? new Date().getFullYear();
  const [month, setMonth] = useState(() => initialMonth(year));
  const cf = useMemo(() => (input && result ? monthlyCashflow(input, result, year, month) : null), [input, result, year, month]);

  if (!input || !result || !cf) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;
  const max = Math.max(cf.netIncome, cf.fixed + cf.variable, 1);
  const noIncome = input.incomes.length === 0;
  const showKlarna = cf.klarna.settlements > 0 || cf.klarna.itemized > 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setMonth(month === 1 ? 12 : month - 1)} hitSlop={12}><Txt variant="h2">‹</Txt></Pressable>
        <Txt variant="label">{MONTHS_TR[month - 1]} {year}</Txt>
        <Pressable onPress={() => setMonth(month === 12 ? 1 : month + 1)} hitSlop={12}><Txt variant="h2">›</Txt></Pressable>
      </View>

      {noIncome ? (
        <Card onPress={() => router.push('/income-form')}>
          <Txt variant="h2">{t('home.addIncomeTitle')}</Txt>
          <Txt variant="muted">{t('home.addIncomeBody')}</Txt>
          <Button title={t('wiz.s4.add')} onPress={() => router.push('/income-form')} />
        </Card>
      ) : null}

      <Card style={{ backgroundColor: c.accentSoft, alignItems: 'flex-start' }}>
        <Txt variant="label">{t('home.remaining')}</Txt>
        <MoneyText cents={cf.remaining} size={40} color={cf.remaining >= 0 ? c.good : c.bad} />
      </Card>

      <Card>
        <Bar label={t('home.income')} cents={cf.netIncome} max={max} color={c.good} />
        <Bar label={t('home.fixed')} cents={cf.fixed} max={max} color={c.accent} />
        <Bar label={t('home.variable')} cents={cf.variable} max={max} color={c.warn} />
      </Card>

      <Card onPress={() => router.push('/tax')}>
        <Txt variant="label">{t('home.refund')}</Txt>
        <MoneyText cents={Math.round(result.refund * 100)} size={28} signed color={result.refund >= 0 ? c.good : c.bad} />
        <Txt variant="muted">{result.refund >= 0 ? t('home.refundPositive') : t('home.refundNegative')}</Txt>
      </Card>

      {showKlarna ? (
        <Card>
          <Txt variant="h2">{t('home.klarna')}</Txt>
          {cf.klarna.unexplained > 0 ? (
            <>
              <Txt variant="muted">{t('home.klarnaBody', {
                settlements: fmt(cf.klarna.settlements), itemized: fmt(cf.klarna.itemized), unexplained: fmt(cf.klarna.unexplained) })}</Txt>
              <Button variant="ghost" title={t('home.klarnaAdd')} onPress={() => router.push('/quick-add')} />
            </>
          ) : <Txt variant="muted">{t('home.klarnaOk')}</Txt>}
        </Card>
      ) : null}

      <Txt variant="label" style={{ marginTop: space.sm }}>{t('home.advice')}</Txt>
      {advice.length === 0 ? <Txt variant="muted">{t('home.noAdvice')}</Txt> : null}
      {advice.slice(0, 3).map((a) => (
        <Card key={a.id} style={{ borderRadius: radius.md }}>
          <Txt variant="h2">{a.titleTr}</Txt>
          <Txt variant="muted">{a.bodyTr}</Txt>
        </Card>
      ))}
    </Screen>
  );
}
