import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { incomeInMonth } from '../src/domain/incomeMonth';
import { fmt, type Cents } from '../src/domain/money';
import { getParams } from '../src/domain/params';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { monthLabel } from '../src/ui/budgetUi';
import { Banner, Button, MoneyField, Screen, Txt } from '../src/ui/kit';
import { space } from '../src/ui/theme';

/** Bir gelirin belirli aydaki gerçek netini gir (saatle değişen maaş, prim, eksik ay). */
export default function MonthActual() {
  const { id, month, paid } = useLocalSearchParams<{ id: string; month: string; paid?: string }>();
  const profile = useTaxInput((s) => s.profile);
  const inc = useTaxInput((s) => s.incomes.find((i) => i.id === id));
  const existing = useTaxInput((s) => s.actuals.find((a) => a.incomeId === id && a.month === month));
  const setActual = useTaxInput((s) => s.setActual);
  const clearActual = useTaxInput((s) => s.clearActual);
  const [cents, setCents] = useState<Cents | undefined>(existing?.netCents);

  const estimate = useMemo(() => {
    if (!profile || !inc || !month) return null;
    return incomeInMonth(inc, month, profile, getParams(Number(month.slice(0, 4))).params);
  }, [profile, inc, month]);

  if (!inc || !month) return <Screen><Txt>-</Txt></Screen>;
  return (
    <Screen>
      <Txt variant="title">{t('actual.title')}</Txt>
      <Txt variant="muted">{t('actual.body', { month: monthLabel(month), label: inc.label })}</Txt>
      {paid && paid !== month ? <Banner tone="info" text={t('actual.lagHint', { work: monthLabel(month), paid: monthLabel(paid) })} /> : null}
      <View style={{ gap: space.md }}>
        <MoneyField label={t('actual.amount')} cents={cents} onChange={setCents} autoFocus />
        {estimate ? <Banner tone="info" text={t('actual.estimate', { amount: fmt(estimate.netCents) })} /> : null}
        <Button title={t('common.save')} disabled={!cents || cents <= 0}
          onPress={() => { if (cents) setActual({ incomeId: inc.id, month, netCents: cents }); router.back(); }} />
        {existing ? <Button variant="ghost" title={t('actual.reset')} onPress={() => { clearActual(inc.id, month); router.back(); }} /> : null}
        <Button variant="ghost" title={t('common.cancel')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
