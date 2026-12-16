import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { fmt } from '../../src/domain/money';
import { t } from '../../src/i18n';
import { MONTHS_TR } from '../../src/i18n/months';
import type { TrKey } from '../../src/i18n/tr';
import { useTaxInput } from '../../src/state/useTaxInput';
import { Button, Card, Chips, Row, Screen, Txt } from '../../src/ui/kit';
import { categoryLabel } from '../../src/ui/options';
import { space, useTheme } from '../../src/ui/theme';

function Fixed() {
  const recurring = useTaxInput((s) => s.recurring);
  return (
    <View style={{ gap: space.md }}>
      {recurring.length === 0 ? <Txt variant="muted">{t('exp.fixed.none')}</Txt> : null}
      {recurring.map((e) => (
        <Card key={e.id} onPress={() => router.push({ pathname: '/expense-form', params: { id: e.id } })}>
          <Row left={<Txt variant="h2">{e.label}</Txt>}
            right={`${fmt(e.amountCents)} ${e.interval === 'monthly' ? t('common.perMonth') : e.interval === 'yearly' ? t('common.perYear') : '/3 ay'}`} />
          <Txt variant="muted">{categoryLabel(e.category)} · {t(`exp.assignment.${e.assignment}` as TrKey)}
            {e.assignment !== 'private' ? ` · %${e.businessSharePct}` : ''}</Txt>
        </Card>
      ))}
      <Button title={t('exp.fixed.new')} onPress={() => router.push('/expense-form')} />
    </View>
  );
}

function Spending() {
  const c = useTheme();
  const year = useTaxInput((s) => s.profile?.taxYear ?? new Date().getFullYear());
  const all = useTaxInput((s) => s.transactions);
  const del = useTaxInput((s) => s.deleteTransaction);
  const [month, setMonth] = useState(() => (new Date().getFullYear() === year ? new Date().getMonth() + 1 : 12));
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const list = useMemo(() => all.filter((x) => x.date.startsWith(prefix)), [all, prefix]);
  const total = list.filter((x) => !x.isKlarnaSettlement && !x.matchedRecurringId).reduce((a, x) => a + x.amountCents, 0);

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setMonth(month === 1 ? 12 : month - 1)} hitSlop={12}><Txt variant="h2">‹</Txt></Pressable>
        <Txt variant="label">{MONTHS_TR[month - 1]} {year}</Txt>
        <Pressable onPress={() => setMonth(month === 12 ? 1 : month + 1)} hitSlop={12}><Txt variant="h2">›</Txt></Pressable>
      </View>
      <Row left={t('exp.spendingTotal')} right={<Txt variant="h2">{fmt(total)}</Txt>} />
      <Button title={t('exp.quick')} onPress={() => router.push('/quick-add')} />
      <Button variant="ghost" title={t('exp.import')} onPress={() => router.push('/import-csv')} />
      {list.length === 0 ? <Txt variant="muted">{t('exp.spending.none')}</Txt> : null}
      {list.map((x) => (
        <Card key={x.id} onPress={() => Alert.alert(t('common.confirmDelete'), `${x.label} · ${fmt(x.amountCents)}`, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.delete'), style: 'destructive', onPress: () => del(x.id) },
        ])}>
          <Row left={<Txt style={{ fontWeight: '600' }}>{x.label}</Txt>} right={fmt(x.amountCents)} />
          <Txt variant="muted" color={x.isKlarnaSettlement || x.matchedRecurringId ? c.warn : undefined}>
            {x.date.slice(8, 10)}.{x.date.slice(5, 7)} · {categoryLabel(x.category)}
            {x.isKlarnaSettlement ? ` · ${t('exp.settlement')}` : ''}{x.matchedRecurringId ? ` · ${t('exp.matched')}` : ''}
            {x.source === 'klarna' ? ' · Klarna' : ''}
          </Txt>
        </Card>
      ))}
    </View>
  );
}

export default function Expenses() {
  const [tab, setTab] = useState<'fixed' | 'spending'>('fixed');
  return (
    <Screen>
      <Txt variant="title">{t('tab.expenses')}</Txt>
      <Chips options={[{ value: 'fixed' as const, label: t('exp.tab.fixed') }, { value: 'spending' as const, label: t('exp.tab.spending') }]}
        value={tab} onChange={setTab} />
      {tab === 'fixed' ? <Fixed /> : <Spending />}
    </Screen>
  );
}
