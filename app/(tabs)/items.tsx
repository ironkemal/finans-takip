import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { fmt } from '../../src/domain/money';
import { t } from '../../src/i18n';
import { MONTHS_TR } from '../../src/i18n/months';
import type { TrKey } from '../../src/i18n/tr';
import { useTaxInput } from '../../src/state/useTaxInput';
import { contractStatus, intervalMonths } from '../../src/domain/contracts';
import { EXPENSE_PRESETS } from '../../src/domain/presets';
import { formatDateDe, todayIso } from '../../src/domain/dates';
import type { RecurringExpense } from '../../src/domain/types';
import { monthLabel } from '../../src/ui/budgetUi';
import { MoneyText } from '../../src/ui/kit';
import { fmtRound } from '../../src/domain/money';
import { Button, Card, Chips, Row, Screen, Txt } from '../../src/ui/kit';
import { categoryLabel } from '../../src/ui/options';
import { space, useTheme } from '../../src/ui/theme';

const intervalText = (e: RecurringExpense) =>
  e.interval === 'monthly' ? t('common.perMonth') : e.interval === 'once' ? ` · ${t('exp.interval.once')}`
    : ` · ${t('items.every', { n: intervalMonths(e.interval) })}`;

function Fixed() {
  const recurring = useTaxInput((s) => s.recurring);
  const today = todayIso().slice(0, 7);
  const used = new Set(recurring.map((r) => r.presetKey).filter(Boolean));
  const suggestions = EXPENSE_PRESETS.filter((p) => !used.has(p.key));
  return (
    <View style={{ gap: space.md }}>
      {recurring.length === 0 ? <Txt variant="muted">{t('exp.fixed.none')}</Txt> : null}
      {recurring.map((e) => {
        const st = contractStatus(e, today);
        const contractLine = st.phase === 'minTerm' ? t('items.cancelBy', { m: monthLabel(st.cancelBy!) })
          : st.phase === 'rolling' ? t('items.rolling') : st.phase === 'ended' ? t('exp.status.ended') : null;
        return (
          <Card key={e.id} onPress={() => router.push({ pathname: '/expense-form', params: { id: e.id } })}>
            <Row left={<Txt variant="h2">{e.label}</Txt>} right={`${fmt(e.amountCents)}${intervalText(e)}`} />
            <Txt variant="muted">{categoryLabel(e.category)}{e.assignment !== 'private' ? ` · ${t(`exp.assignment.${e.assignment}` as TrKey)} %${e.businessSharePct}` : ''}
              {e.endDate ? ` · → ${formatDateDe(e.endDate)}` : ''}</Txt>
            {contractLine ? <Txt variant="muted">{contractLine}</Txt> : null}
          </Card>
        );
      })}
      <Button title={t('exp.fixed.new')} onPress={() => router.push('/expense-form')} />
      <Button variant="ghost" title={t('exp.importFixed')} onPress={() => router.push('/import-csv')} />
      {suggestions.length > 0 ? (
        <View style={{ gap: space.sm, marginTop: space.md }}>
          <Txt variant="label">{t('items.suggested')}</Txt>
          <Txt variant="muted">{t('items.suggestedBody')}</Txt>
          {suggestions.map((p) => (
            <Card key={p.key} onPress={() => router.push({ pathname: '/expense-form', params: { preset: p.key } })}>
              <Row left={<Txt>{t(`preset.${p.key}` as TrKey)}</Txt>}
                right={<Txt variant="muted">{p.cents ? fmt(p.cents) : '…'} {t(`exp.interval.${p.interval}` as TrKey).toLowerCase()} ＋</Txt>} />
            </Card>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Spending() {
  const c = useTheme();
  const [year, setYear] = useState(new Date().getFullYear());
  const all = useTaxInput((s) => s.transactions);
  const del = useTaxInput((s) => s.deleteTransaction);
  const [month, setMonthRaw] = useState(() => new Date().getMonth() + 1);
  const setMonth = (m: number) => {
    if (m === 12 && month === 1) setYear(year - 1);
    if (m === 1 && month === 12) setYear(year + 1);
    setMonthRaw(m);
  };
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

function Incomes() {
  const incomes = useTaxInput((s) => s.incomes);
  const hasPartner = useTaxInput((s) => !!s.profile?.partner);
  return (
    <View style={{ gap: space.md }}>
      {incomes.length === 0 ? <Txt variant="muted">{t('inc.none')}</Txt> : null}
      {incomes.map((i) => (
        <Card key={i.id} onPress={() => router.push({ pathname: '/income-form', params: { id: i.id } })}>
          <Row left={<Txt variant="h2">{i.label}</Txt>} right={i.netMonthlyCents ? <MoneyText cents={i.netMonthlyCents} size={18} /> : null} />
          <Txt variant="muted">{t(`inc.kind.${i.kind}` as TrKey)}{hasPartner ? ` · ${i.owner === 'partner' ? t('items.partner') : t('items.mine')}` : ''}
            {i.grossMonthlyCents ? ` · ${t('amt.basis.gross')} ${fmtRound(i.grossMonthlyCents)}${t('common.perMonth')}` : ''}
            {i.startDate ? ` · ${i.startDate.slice(8, 10)}.${i.startDate.slice(5, 7)}.${i.startDate.slice(0, 4)}` : ''}</Txt>
        </Card>
      ))}
      <Button title={t('wiz.s4.add')} onPress={() => router.push('/income-form')} />
    </View>
  );
}

export default function Items() {
  const [tab, setTab] = useState<'incomes' | 'fixed' | 'spending'>('incomes');
  return (
    <Screen>
      <Txt variant="title">{t('items.title')}</Txt>
      <Chips options={[{ value: 'incomes' as const, label: t('items.incomes') }, { value: 'fixed' as const, label: t('items.fixed') },
        { value: 'spending' as const, label: t('items.spending') }]} value={tab} onChange={setTab} />
      {tab === 'incomes' ? <Incomes /> : tab === 'fixed' ? <Fixed /> : <Spending />}
    </Screen>
  );
}
