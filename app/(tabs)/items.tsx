import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { contractStatus, intervalMonths, monthShare } from '../../src/domain/contracts';
import { formatDateDe, todayIso } from '../../src/domain/dates';
import { addMonths } from '../../src/domain/months';
import { EXPENSE_PRESETS } from '../../src/domain/presets';
import type { ExpenseCategory, RecurringExpense } from '../../src/domain/types';
import { t } from '../../src/i18n';
import type { TrKey } from '../../src/i18n/tr';
import { useTaxInput } from '../../src/state/useTaxInput';
import { monthLabel, MonthSwitch } from '../../src/ui/budgetUi';
import { Button, Card, Chips, Collapsible, Divided, Header, Icon, ListRow, Row, Screen, Segmented, Txt, useMoney } from '../../src/ui/kit';
import { categoryLabel } from '../../src/ui/options';
import { radius, space, useTheme } from '../../src/ui/theme';

type Tab = 'incomes' | 'fixed' | 'spending';

const intervalText = (e: RecurringExpense) =>
  e.interval === 'monthly' ? t('common.perMonth') : e.interval === 'once' ? ` · ${t('exp.interval.once')}`
    : ` · ${t('items.every', { n: intervalMonths(e.interval) })}`;

function Fixed() {
  const recurring = useTaxInput((s) => s.recurring);
  const { m } = useMoney();
  const today = todayIso().slice(0, 7);
  const used = new Set(recurring.map((r) => r.presetKey).filter(Boolean));
  const suggestions = EXPENSE_PRESETS.filter((p) => !used.has(p.key));
  const active = recurring.filter((e) => contractStatus(e, today).phase !== 'ended');
  const ended = recurring.filter((e) => contractStatus(e, today).phase === 'ended');
  const monthly = active.reduce((a, e) => a + monthShare(e, today).cents, 0);

  const row = (e: RecurringExpense) => {
    const st = contractStatus(e, today);
    const contractLine = st.phase === 'minTerm' ? t('items.cancelBy', { m: monthLabel(st.cancelBy!) })
      : st.phase === 'rolling' ? t('items.rolling') : st.phase === 'ended' ? t('exp.status.ended') : null;
    const sub = [categoryLabel(e.category),
      e.assignment !== 'private' ? `${t(`exp.assignment.${e.assignment}` as TrKey)} %${e.businessSharePct}` : null,
      e.endDate ? `→ ${formatDateDe(e.endDate)}` : null, contractLine].filter(Boolean).join(' · ');
    return <ListRow key={e.id} title={e.label} subtitle={sub} right={`${m(e.amountCents)}${intervalText(e)}`}
      onPress={() => router.push({ pathname: '/expense-form', params: { id: e.id } })} />;
  };

  return (
    <View style={{ gap: space.md }}>
      {recurring.length > 0 ? <Row left={<Txt variant="muted">{t('items.fixedMonthly', { n: active.length })}</Txt>}
        right={<Txt variant="h2">{m(monthly)}</Txt>} /> : null}
      {recurring.length === 0 ? <Txt variant="muted">{t('exp.fixed.none')}</Txt> : <Card><Divided>{active.map(row)}</Divided></Card>}
      {ended.length > 0 ? (
        <Collapsible title={t('items.ended', { n: ended.length })}>
          <Card><Divided>{ended.map(row)}</Divided></Card>
        </Collapsible>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button title={t('items.newShort')} icon="add" compact onPress={() => router.push('/expense-form')} /></View>
        <View style={{ flex: 1 }}><Button variant="ghost" title={t('items.csvShort')} icon="document-text-outline" compact onPress={() => router.push('/import-csv')} /></View>
      </View>
      {suggestions.length > 0 ? (
        <Collapsible title={t('items.suggested')}>
          <Txt variant="muted">{t('items.suggestedBody')}</Txt>
          <Card>
            <Divided>
              {suggestions.map((p) => (
                <ListRow key={p.key} title={t(`preset.${p.key}` as TrKey)}
                  subtitle={`${p.cents ? m(p.cents) : '…'} ${t(`exp.interval.${p.interval}` as TrKey).toLowerCase()}`}
                  leading={<Icon name="add-circle-outline" />}
                  onPress={() => router.push({ pathname: '/expense-form', params: { preset: p.key } })} />
              ))}
            </Divided>
          </Card>
        </Collapsible>
      ) : null}
    </View>
  );
}

function Spending({ initialMonth, initialCat }: { initialMonth?: string; initialCat?: ExpenseCategory }) {
  const c = useTheme();
  const { m } = useMoney();
  const all = useTaxInput((s) => s.transactions);
  const [month, setMonth] = useState(initialMonth ?? todayIso().slice(0, 7));
  const [catRaw, setCat] = useState<ExpenseCategory | 'all'>(initialCat ?? 'all');
  const [q, setQ] = useState('');
  useEffect(() => { if (initialMonth) setMonth(initialMonth); }, [initialMonth]);
  useEffect(() => { if (initialCat) setCat(initialCat); }, [initialCat]);

  const inMonth = useMemo(() => all.filter((x) => x.date.startsWith(month)), [all, month]);
  const cats = useMemo(() => [...new Set(inMonth.map((x) => x.category))], [inMonth]);
  // Ay değişince o ayda olmayan kategori filtresi kendiliğinden kalkar.
  const cat = catRaw !== 'all' && !cats.includes(catRaw) ? 'all' : catRaw;
  const needle = q.trim().toLocaleLowerCase('tr');
  const list = inMonth.filter((x) => (cat === 'all' || x.category === cat) && (!needle || x.label.toLocaleLowerCase('tr').includes(needle)));
  const counted = (x: (typeof list)[number]) => !x.isKlarnaSettlement && !x.matchedRecurringId;
  const total = list.filter(counted).reduce((a, x) => a + x.amountCents, 0);
  const days = [...new Set(list.map((x) => x.date))];

  return (
    <View style={{ gap: space.md }}>
      <MonthSwitch value={month} onPrev={() => setMonth(addMonths(month, -1))} onNext={() => setMonth(addMonths(month, 1))} />
      <Row left={<Txt variant="muted">{t('items.spendCount', { n: list.filter(counted).length })}</Txt>} right={<Txt variant="h2">{m(total)}</Txt>} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button title={t('items.quickShort')} icon="add" compact onPress={() => router.push({ pathname: '/quick-add', params: { month } })} /></View>
        <View style={{ flex: 1 }}><Button variant="ghost" title={t('items.csvShort')} icon="document-text-outline" compact onPress={() => router.push('/import-csv')} /></View>
      </View>
      {inMonth.length > 0 ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: radius.md, paddingHorizontal: space.md }}>
            <Icon name="search" size={18} color={c.muted} />
            <TextInput value={q} onChangeText={setQ} placeholder={t('items.search')} placeholderTextColor={c.muted} accessibilityLabel={t('items.search')}
              style={{ flex: 1, paddingVertical: 10, fontSize: 15, color: c.ink }} />
          </View>
          {cats.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: space.lg }}>
              <Chips options={[{ value: 'all' as const, label: t('items.allCats') }, ...cats.map((k) => ({ value: k, label: categoryLabel(k) }))]}
                value={cat} onChange={setCat} />
            </ScrollView>
          ) : null}
        </>
      ) : null}
      {list.length === 0 ? <Txt variant="muted">{t('exp.spending.none')}</Txt> : null}
      {days.map((d) => (
        <View key={d} style={{ gap: space.xs }}>
          <Txt variant="label">{formatDateDe(d)}</Txt>
          <Card style={{ paddingVertical: space.sm }}>
            <Divided>
              {list.filter((x) => x.date === d).map((x) => (
                <ListRow key={x.id} title={x.label}
                  subtitle={[categoryLabel(x.category), x.isKlarnaSettlement ? t('exp.settlement') : null,
                    x.matchedRecurringId ? t('exp.matched') : null, x.source === 'klarna' ? 'Klarna' : null].filter(Boolean).join(' · ')}
                  right={m(x.amountCents)} rightColor={counted(x) ? undefined : c.muted}
                  onPress={() => router.push({ pathname: '/quick-add', params: { id: x.id } })} />
              ))}
            </Divided>
          </Card>
        </View>
      ))}
    </View>
  );
}

function Incomes() {
  const incomes = useTaxInput((s) => s.incomes);
  const hasPartner = useTaxInput((s) => !!s.profile?.partner);
  const { m, r } = useMoney();
  return (
    <View style={{ gap: space.md }}>
      {incomes.length === 0 ? <Txt variant="muted">{t('inc.none')}</Txt> : (
        <Card>
          <Divided>
            {incomes.map((i) => (
              <ListRow key={i.id} title={i.label} right={i.netMonthlyCents ? m(i.netMonthlyCents) : undefined}
                subtitle={[t(`inc.kind.${i.kind}` as TrKey), hasPartner ? (i.owner === 'partner' ? t('items.partner') : t('items.mine')) : null,
                  i.grossMonthlyCents ? `${t('amt.basis.gross')} ${r(i.grossMonthlyCents)}${t('common.perMonth')}` : null,
                  i.startDate ? formatDateDe(i.startDate) : null].filter(Boolean).join(' · ')}
                onPress={() => router.push({ pathname: '/income-form', params: { id: i.id } })} />
            ))}
          </Divided>
        </Card>
      )}
      <Button title={t('wiz.s4.add')} icon="add" compact onPress={() => router.push('/income-form')} />
    </View>
  );
}

export default function Items() {
  const params = useLocalSearchParams<{ tab?: Tab; month?: string; cat?: ExpenseCategory }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'incomes');
  useEffect(() => { if (params.tab) setTab(params.tab); }, [params.tab, params.cat, params.month]);
  return (
    <Screen>
      <Header title={t('items.title')} />
      <Segmented options={[{ value: 'incomes' as const, label: t('items.incomes') }, { value: 'fixed' as const, label: t('exp.tab.fixed') },
        { value: 'spending' as const, label: t('items.spending') }]} value={tab} onChange={setTab} />
      {tab === 'incomes' ? <Incomes /> : tab === 'fixed' ? <Fixed /> : <Spending initialMonth={params.month} initialCat={params.cat} />}
    </Screen>
  );
}
