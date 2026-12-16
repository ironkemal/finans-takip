import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { yearBudget } from '../../src/domain/budget';
import { todayIso } from '../../src/domain/dates';
import { fmt, fmtRound } from '../../src/domain/money';
import { t } from '../../src/i18n';
import { useBudgetInput } from '../../src/state/useTaxInput';
import { monthShort } from '../../src/ui/budgetUi';
import { Card, MoneyText, Row, Screen, Txt } from '../../src/ui/kit';
import { space, useTheme } from '../../src/ui/theme';

export default function Months() {
  const c = useTheme();
  const input = useBudgetInput();
  const today = todayIso().slice(0, 7);
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const list = useMemo(() => (input ? yearBudget(input, year, today) : []), [input, year, today]);
  if (!input) return <Screen><Txt>{t('home.setup')}</Txt></Screen>;

  const total = list.reduce((a, b) => a + b.saved, 0);
  const max = Math.max(1, ...list.map((b) => Math.max(b.income, b.fixed + b.reserve + b.variable)));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setYear(year - 1)} hitSlop={14}><Txt variant="h2">‹</Txt></Pressable>
        <Txt variant="title">{year}</Txt>
        <Pressable onPress={() => setYear(year + 1)} hitSlop={14}><Txt variant="h2">›</Txt></Pressable>
      </View>
      <Card style={{ backgroundColor: c.accentSoft }}>
        <Txt variant="label">{t('months.yearTotal', { year })}</Txt>
        <MoneyText cents={total} size={34} color={total >= 0 ? c.good : c.bad} />
        <Txt variant="muted">{t('months.avgSaved')}: {fmt(Math.round(total / 12))}</Txt>
      </Card>
      <Card>
        <Row left={<Txt variant="label">{' '}</Txt>} right={<Txt variant="muted">{t('months.income')} / {t('months.out')} / {t('months.saved')}</Txt>} />
        {list.map((b) => {
          const out = b.fixed + b.reserve + b.variable;
          const future = b.month > today;
          return (
            <View key={b.month} style={{ gap: 4, opacity: future ? 0.65 : 1 }}>
              <Row
                left={<Txt style={{ fontWeight: b.month === today ? '700' : '500' }}>{monthShort(b.month)}{future ? ` · ${t('months.future')}` : ''}</Txt>}
                right={<Txt variant="muted">{fmtRound(b.income)} / {fmtRound(out)} / <Txt color={b.saved >= 0 ? c.good : c.bad} style={{ fontWeight: '700' }}>{fmtRound(b.saved)}</Txt></Txt>}
              />
              <View style={{ flexDirection: 'row', gap: 2, height: 6 }}>
                <View style={{ width: `${(b.income / max) * 100}%`, backgroundColor: c.good, borderRadius: 3 }} />
              </View>
              <View style={{ flexDirection: 'row', gap: 2, height: 6, marginBottom: space.sm }}>
                <View style={{ width: `${(out / max) * 100}%`, backgroundColor: c.warn, borderRadius: 3 }} />
              </View>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
