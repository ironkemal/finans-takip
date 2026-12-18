import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { yearBudget, type MonthBudget } from '../../src/domain/budget';
import { todayIso } from '../../src/domain/dates';
import { t } from '../../src/i18n';
import { useBudgetInput, useTaxInput } from '../../src/state/useTaxInput';
import { monthLabel, monthShort, MonthSwitch } from '../../src/ui/budgetUi';
import { Button, Card, Collapsible, Legend, MoneyText, Row, Screen, Segmented, Stat, Txt, useMoney } from '../../src/ui/kit';
import { space, useTheme } from '../../src/ui/theme';

type Mode = 'saved' | 'flow';
const CHART_H = 140;
const outOf = (b: MonthBudget) => b.fixed + b.reserve + b.variable;

/** 12 aylık çubuk grafik; çubuğa dokununca o ay seçilir. */
function YearChart({ list, mode, selected, onSelect, today }: {
  list: MonthBudget[]; mode: Mode; selected: string; onSelect: (m: string) => void; today: string;
}) {
  const c = useTheme();
  const maxPos = Math.max(1, ...list.map((b) => (mode === 'saved' ? Math.max(0, b.saved) : Math.max(b.income, outOf(b)))));
  const maxNeg = mode === 'saved' ? Math.max(0, ...list.map((b) => Math.max(0, -b.saved))) : 0;
  const posH = (CHART_H * maxPos) / (maxPos + maxNeg);
  const negH = CHART_H - posH;
  const scale = CHART_H / (maxPos + maxNeg);

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', height: CHART_H, alignItems: 'stretch' }}>
        {list.map((b) => {
          const on = b.month === selected;
          const future = b.month > today;
          const dim = on ? 1 : future ? 0.35 : 0.6;
          return (
            <Pressable key={b.month} onPress={() => onSelect(b.month)} accessibilityRole="button"
              accessibilityLabel={monthLabel(b.month)} accessibilityState={{ selected: on }}
              style={{ flex: 1, alignItems: 'center', borderRadius: 6, backgroundColor: on ? c.sunken : 'transparent' }}>
              {mode === 'saved' ? (
                <>
                  <View style={{ height: posH, width: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                    {b.saved > 0 ? <View style={{ width: '56%', height: Math.max(2, b.saved * scale), backgroundColor: c.good, opacity: dim, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} /> : null}
                  </View>
                  {maxNeg > 0 ? <View style={{ height: 1, width: '100%', backgroundColor: c.line }} /> : null}
                  <View style={{ height: negH, width: '100%', alignItems: 'center' }}>
                    {b.saved < 0 ? <View style={{ width: '56%', height: Math.max(2, -b.saved * scale), backgroundColor: c.bad, opacity: dim, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 }} /> : null}
                  </View>
                </>
              ) : (
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, width: '100%' }}>
                  <View style={{ width: '30%', height: Math.max(2, b.income * scale), backgroundColor: c.good, opacity: dim, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
                  <View style={{ width: '30%', height: Math.max(2, outOf(b) * scale), backgroundColor: c.warn, opacity: dim, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {list.map((b) => (
          <Txt key={b.month} variant="muted" style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: b.month === selected ? '700' : '400' }}
            color={b.month === selected ? c.ink : undefined}>{monthShort(b.month).slice(0, 3)}</Txt>
        ))}
      </View>
    </View>
  );
}

export default function Months() {
  const c = useTheme();
  const { m, r } = useMoney();
  const input = useBudgetInput();
  const goal = useTaxInput((s) => s.prefs.savingsGoalCents);
  const today = todayIso().slice(0, 7);
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [mode, setMode] = useState<Mode>('saved');
  const [picked, setPicked] = useState<string | null>(null);
  const list = useMemo(() => (input ? yearBudget(input, year, today) : []), [input, year, today]);
  if (!input) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;

  const total = list.reduce((a, b) => a + b.saved, 0);
  const past = list.filter((b) => b.month <= today);
  const selected = picked && picked.startsWith(String(year)) ? picked
    : (list.find((b) => b.month === today)?.month ?? list[list.length - 1]?.month ?? `${year}-01`);
  const sel = list.find((b) => b.month === selected);
  const best = past.length ? past.reduce((a, b) => (b.saved > a.saved ? b : a)) : null;
  const goalHits = goal ? past.filter((b) => b.saved >= goal).length : 0;

  return (
    <Screen>
      <MonthSwitch value={`${year}-01`} label={String(year)} onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} />

      <Card style={{ backgroundColor: c.accentSoft }}>
        <Txt variant="label">{t('months.yearTotal', { year })}</Txt>
        <MoneyText cents={total} size={34} color={total >= 0 ? c.good : c.bad} />
        <Txt variant="muted">{t('months.avgSaved')}: {m(Math.round(total / 12))}</Txt>
        {goal && past.length ? <Txt variant="muted">{t('months.goalHits', { n: goalHits, of: past.length })}</Txt> : null}
      </Card>

      <Card style={{ gap: space.md }}>
        <Segmented options={[{ value: 'saved' as const, label: t('months.saved') }, { value: 'flow' as const, label: t('months.flow') }]}
          value={mode} onChange={setMode} />
        <YearChart list={list} mode={mode} selected={selected} onSelect={setPicked} today={today} />
        {mode === 'flow' ? <Legend items={[{ color: c.good, label: t('months.income') }, { color: c.warn, label: t('months.out') }]} /> : null}
      </Card>

      {sel ? (
        <Card>
          <Row left={<Txt variant="h2">{monthLabel(sel.month)}</Txt>}
            right={sel.month > today ? <Txt variant="muted">{t('months.future')}</Txt> : null} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Stat label={t('months.income')} value={r(sel.income)} />
            <Stat label={t('months.out')} value={r(outOf(sel))} />
            <Stat label={t('months.saved')} value={r(sel.saved)} color={sel.saved >= 0 ? c.good : c.bad} />
          </View>
          {sel.savingsRate !== null && sel.saved > 0 ? <Txt variant="muted">{t('home.rate', { pct: Math.round(sel.savingsRate * 100) })}</Txt> : null}
          <Button variant="ghost" compact icon="open-outline" title={t('months.openMonth')}
            onPress={() => router.navigate({ pathname: '/', params: { month: sel.month } })} />
        </Card>
      ) : null}

      {best && best.saved > 0 ? <Txt variant="muted">{t('months.best', { month: monthLabel(best.month), amount: m(best.saved) })}</Txt> : null}

      <Collapsible title={t('months.table')}>
        <Card>
          {list.map((b) => (
            <Row key={b.month}
              left={<Txt style={{ fontWeight: b.month === today ? '700' : '500' }}>{monthShort(b.month)}{b.month > today ? ` · ${t('months.future')}` : ''}</Txt>}
              right={<Txt variant="muted" style={{ fontVariant: ['tabular-nums'] }}>{r(b.income)} / {r(outOf(b))} / <Txt color={b.saved >= 0 ? c.good : c.bad} style={{ fontWeight: '700' }}>{r(b.saved)}</Txt></Txt>} />
          ))}
          <Txt variant="muted" style={{ textAlign: 'right' }}>{t('months.income')} / {t('months.out')} / {t('months.saved')}</Txt>
        </Card>
      </Collapsible>
    </Screen>
  );
}
