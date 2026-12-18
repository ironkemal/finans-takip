import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { budgetRange } from '../../src/domain/budget';
import { contractStatus } from '../../src/domain/contracts';
import { todayIso } from '../../src/domain/dates';
import { addMonths } from '../../src/domain/months';
import { t } from '../../src/i18n';
import { useBudgetInput, useTaxData, useTaxInput } from '../../src/state/useTaxInput';
import { LineRow, monthLabel, MonthSwitch } from '../../src/ui/budgetUi';
import {
  Button, Card, IconButton, Legend, MoneyText, Progress, Screen, SectionCard, StackBar, Txt, useMoney,
} from '../../src/ui/kit';
import { categoryLabel } from '../../src/ui/options';
import { radius, space, useTheme } from '../../src/ui/theme';

export default function Home() {
  const c = useTheme();
  const { m } = useMoney();
  const input = useBudgetInput();
  const { result, advice } = useTaxData();
  const prefs = useTaxInput((s) => s.prefs);
  const setPrefs = useTaxInput((s) => s.setPrefs);
  const recurring = useTaxInput((s) => s.recurring);
  const params = useLocalSearchParams<{ month?: string }>();
  const today = todayIso().slice(0, 7);
  const [month, setMonth] = useState(params.month ?? today);
  const [showRate, setShowRate] = useState(false);
  useEffect(() => { if (params.month) setMonth(params.month); }, [params.month]);
  const b = useMemo(() => (input ? budgetRange(input, month, 1, today)[0] : null), [input, month, today]);

  // Fesih için son ayı önümüzdeki 2 ay içinde olan sözleşmeler.
  const upcoming = useMemo(() => recurring
    .map((e) => ({ e, st: contractStatus(e, today) }))
    .filter(({ st }) => st.phase === 'minTerm' && st.cancelBy! >= today && st.cancelBy! <= addMonths(today, 2)), [recurring, today]);

  if (!input || !b) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;
  const positive = b.saved >= 0;
  const out = b.fixed + b.reserve + b.variable;
  const goal = prefs.savingsGoalCents;
  const limit = prefs.spendingLimitCents;
  const ratePct = b.income > 0 ? Math.round((b.saved / b.income) * 100) : null;
  const maxCat = Math.max(1, ...b.variableByCategory.map((v) => v.cents));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <View style={{ flex: 1 }}>
          <MonthSwitch value={month} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} />
        </View>
        <IconButton name={prefs.hideAmounts ? 'eye-off-outline' : 'eye-outline'} label={prefs.hideAmounts ? t('ui.show') : t('ui.hide')}
          onPress={() => setPrefs({ hideAmounts: !prefs.hideAmounts })} />
        <IconButton name="settings-outline" label={t('home.settings')} onPress={() => router.push('/settings')} />
      </View>
      {month !== today ? (
        <Pressable onPress={() => setMonth(today)} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: -space.sm }}>
          <Txt variant="muted" color={c.accent} style={{ fontWeight: '700' }}>{t('ui.today')}</Txt>
        </Pressable>
      ) : null}

      {input.incomes.length === 0 ? (
        <Card onPress={() => router.push('/income-form')}>
          <Txt variant="h2">{t('home.addIncomeTitle')}</Txt>
          <Txt variant="muted">{t('home.addIncomeBody')}</Txt>
          <Button title={t('wiz.s4.add')} icon="add" onPress={() => router.push('/income-form')} />
        </Card>
      ) : null}

      {/* Özet: dokununca tutar ↔ birikim oranı */}
      <Card style={{ backgroundColor: positive ? c.accentSoft : c.badSoft, gap: space.md }}
        onPress={ratePct !== null ? () => setShowRate(!showRate) : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt variant="label">{positive ? t('home.saved') : t('home.savedNeg')}</Txt>
          {ratePct !== null ? <Txt variant="muted" style={{ fontSize: 12 }}>{showRate ? t('home.showAmount') : t('home.showRate')}</Txt> : null}
        </View>
        {showRate && ratePct !== null ? (
          <Txt variant="title" style={{ fontSize: 42 }} color={positive ? c.good : c.bad}>%{ratePct}</Txt>
        ) : (
          <MoneyText cents={b.saved} size={42} color={positive ? c.good : c.bad} />
        )}
        <StackBar parts={[
          { value: b.fixed, color: c.fixed }, { value: b.reserve, color: c.reserve },
          { value: b.variable, color: c.warn }, { value: Math.max(0, b.saved), color: c.good },
        ]} />
        <Legend items={[
          { color: c.fixed, label: t('home.split.fixed'), value: m(b.fixed) },
          ...(b.reserve > 0 ? [{ color: c.reserve, label: t('home.split.reserve'), value: m(b.reserve) }] : []),
          { color: c.warn, label: t('home.split.variable'), value: m(b.variable) },
          { color: c.good, label: t('home.split.income'), value: m(b.income) },
        ]} />
        {goal ? (
          <View style={{ gap: 6 }}>
            <Progress value={Math.max(0, b.saved)} max={goal} color={c.good} over={c.good} />
            <Txt variant="muted">{b.saved >= goal ? t('home.goalHit', { goal: m(goal) }) : t('home.goalLeft', { goal: m(goal), amount: m(goal - b.saved) })}</Txt>
          </View>
        ) : null}
      </Card>

      {upcoming.length > 0 ? (
        <Card style={{ backgroundColor: c.warnSoft }}>
          <Txt variant="label" color={c.warn}>{t('home.upcoming')}</Txt>
          {upcoming.map(({ e, st }) => (
            <Pressable key={e.id} onPress={() => router.push({ pathname: '/expense-form', params: { id: e.id } })} accessibilityRole="button">
              <Txt>{t('home.upcomingRow', { label: e.label, month: monthLabel(st.cancelBy!) })}</Txt>
            </Pressable>
          ))}
        </Card>
      ) : null}

      <SectionCard title={t('home.incomeSection')} total={m(b.income)} count={b.incomeLines.length} startOpen={b.incomeLines.length <= 4}>
        {b.incomeLines.map((l) => (
          <LineRow key={l.key} l={l} onPress={l.incomeId
            ? () => router.push({ pathname: '/month-actual', params: { id: l.incomeId, month: l.workMonth ?? month, paid: month } }) : undefined} />
        ))}
        {b.incomeLines.some((l) => l.incomeId) ? <Txt variant="muted" style={{ marginTop: space.xs }}>{t('home.tapActual')}</Txt> : null}
      </SectionCard>

      <SectionCard title={t('home.fixedSection')} total={`−${m(b.fixed)}`} count={b.fixedLines.length} startOpen={false}>
        {b.fixedLines.map((l) => (
          <LineRow key={l.key} l={l} sign="−" onPress={l.recurringId
            ? () => router.push({ pathname: '/expense-form', params: { id: l.recurringId } }) : undefined} />
        ))}
      </SectionCard>

      {b.reserve > 0 ? <SectionCard title={t('home.reserveSection')} total={`−${m(b.reserve)}`} info={t('home.reserveInfo')} /> : null}

      <SectionCard title={t('home.variableSection')} total={`−${m(b.variable)}`} count={b.variableByCategory.length}
        footer={<Button title={t('home.addSpending')} icon="add" compact onPress={() => router.push({ pathname: '/quick-add', params: { month } })} />}>
        {limit ? (
          <View style={{ gap: 6, marginBottom: space.sm }}>
            <Progress value={b.variable} max={limit} color={c.warn} />
            <Txt variant="muted" color={b.variable > limit ? c.bad : undefined}>
              {b.variable > limit ? t('home.limitOver', { limit: m(limit), amount: m(b.variable - limit) })
                : t('home.limitLeft', { limit: m(limit), amount: m(limit - b.variable) })}
            </Txt>
          </View>
        ) : null}
        {b.variableEstimated ? <Txt variant="muted">{t('home.estimateVar')}</Txt> : null}
        {!b.variableEstimated && b.variableByCategory.length === 0 ? <Txt variant="muted">{t('home.noSpending')}</Txt> : null}
        {b.variableByCategory.map((v) => (
          <Pressable key={v.category} accessibilityRole="button"
            onPress={() => router.push({ pathname: '/items', params: { tab: 'spending', month, cat: v.category } })}
            style={({ pressed }) => ({ gap: 4, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: pressed ? c.sunken : 'transparent' })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
              <Txt style={{ flexShrink: 1 }}>{categoryLabel(v.category)}</Txt>
              <Txt style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>−{m(v.cents)}</Txt>
            </View>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: c.dark ? c.line : c.sunken }}>
              <View style={{ width: `${(v.cents / maxCat) * 100}%`, height: 4, borderRadius: 2, backgroundColor: c.warn }} />
            </View>
          </Pressable>
        ))}
        {b.klarna.unexplained > 0 ? (
          <Txt variant="muted">{t('home.klarnaBody', { settlements: m(b.klarna.settlements), itemized: m(b.klarna.itemized), unexplained: m(b.klarna.unexplained) })}</Txt>
        ) : null}
      </SectionCard>

      {result && prefs.showTaxOnHome ? (
        <Card onPress={() => router.push('/tax')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label">{t('home.refund')} · {result.year}</Txt>
            <MoneyText cents={Math.round(result.refund * 100)} size={24} signed color={result.refund >= 0 ? c.good : c.bad} />
            <Txt variant="muted">{result.refund >= 0 ? t('home.refundPositive') : t('home.refundNegative')}</Txt>
          </View>
          <Txt variant="h2" color={c.muted}>›</Txt>
        </Card>
      ) : null}

      {prefs.showTips && advice.length > 0 ? (
        <Card style={{ borderRadius: radius.md }} onPress={() => router.push('/tax')}>
          <Txt variant="label">{t('home.tip')}{advice.length > 1 ? ` · ${t('home.moreTips', { n: advice.length - 1 })}` : ''}</Txt>
          <Txt style={{ fontWeight: '700' }}>{advice[0].titleTr}</Txt>
          <Txt variant="muted">{advice[0].bodyTr}</Txt>
        </Card>
      ) : null}
    </Screen>
  );
}
