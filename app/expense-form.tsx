import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { insertChange } from '../src/domain/changes';
import { addMonths } from '../src/domain/months';
import { newId } from '../src/db/id';
import { DEDUCTION_RULES } from '../src/domain/deductions';
import { isIsoDate, todayIso } from '../src/domain/dates';
import { contractStatus } from '../src/domain/contracts';
import { presetByKey } from '../src/domain/presets';
import type { TrKey } from '../src/i18n/tr';
import { MonthField, monthLabel } from '../src/ui/budgetUi';
import { fmt, type Cents } from '../src/domain/money';
import { computeTax } from '../src/domain/taxEngine';
import type { Assignment, ExpenseCategory, Owner, RecurringExpense } from '../src/domain/types';
import { t } from '../src/i18n';
import { useTaxData, useTaxInput } from '../src/state/useTaxInput';
import { Banner, Button, Chips, Collapsible, DateField, Field, FieldLabel, InfoButton, MoneyField, NumberField, Row, Screen, ToggleRow, Txt } from '../src/ui/kit';
import { assignmentOptions, categoryOptions } from '../src/ui/options';
import { space, useTheme } from '../src/ui/theme';

export default function ExpenseForm() {
  const { id, preset: presetKey } = useLocalSearchParams<{ id?: string; preset?: string }>();
  const preset = presetByKey(presetKey);
  const { input } = useTaxData();
  const upsert = useTaxInput((s) => s.upsertRecurring);
  const del = useTaxInput((s) => s.deleteRecurring);
  const initial = id ? input?.recurring.find((r) => r.id === id) : undefined;
  const year = input?.profile.taxYear ?? new Date().getFullYear();

  const presetCat = preset?.category ?? 'other';
  const [label, setLabel] = useState(initial?.label ?? (preset ? t(`preset.${preset.key}` as TrKey) : ''));
  const [amount, setAmount] = useState<Cents | undefined>(initial?.amountCents ?? preset?.cents);
  const [interval, setInterval] = useState<RecurringExpense['interval']>(initial?.interval ?? preset?.interval ?? 'monthly');
  const [start, setStart] = useState(initial?.startDate ?? `${todayIso().slice(0, 7)}-01`);
  const [end, setEnd] = useState(initial?.endDate ?? '');
  const [spread, setSpread] = useState(initial?.spread ?? true);
  const [hasContract, setHasContract] = useState(initial ? !!initial.contract : !!preset?.termMonths);
  const [term, setTerm] = useState(initial?.contract?.minTermMonths ?? preset?.termMonths ?? 24);
  const [notice, setNotice] = useState(initial?.contract?.noticeMonths ?? preset?.noticeMonths ?? 1);
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? presetCat);
  const [assignment, setAssignment] = useState<Assignment>(initial?.assignment ?? DEDUCTION_RULES[presetCat].defaultAssignment);
  const [share, setShare] = useState(initial?.businessSharePct ?? DEDUCTION_RULES[presetCat].sharePctDefault);
  const [paidVia, setPaidVia] = useState<RecurringExpense['paidVia']>(initial?.paidVia ?? 'sparkasse');
  const [owner, setOwner] = useState<Owner>(initial?.owner ?? 'self');
  const hasPartner = !!input?.profile.partner;
  const c = useTheme();
  const [changes, setChanges] = useState<{ from: string; amountCents: Cents }[]>(initial?.changes ?? []);
  const [chFrom, setChFrom] = useState(addMonths(todayIso().slice(0, 7), 1));
  const [chAmount, setChAmount] = useState<Cents | undefined>();

  const pickCategory = (c: ExpenseCategory) => {
    setCategory(c);
    const rule = DEDUCTION_RULES[c];
    setAssignment(rule.defaultAssignment);
    setShare(rule.sharePctDefault);
  };

  const startOk = isIsoDate(start);
  const endOk = end === '' || isIsoDate(end);
  const valid = label.trim() !== '' && amount !== undefined && amount > 0 && startOk && endOk;

  const candidate: RecurringExpense | null = valid && amount !== undefined ? {
    id: initial?.id ?? 'candidate', label: label.trim(), amountCents: amount, interval, startDate: start,
    endDate: end === '' ? undefined : end, category, assignment, businessSharePct: assignment === 'private' ? 0 : share, paidVia,
    owner: owner === 'partner' ? 'partner' : undefined,
    spread: interval === 'monthly' || interval === 'once' ? undefined : spread,
    contract: hasContract && interval !== 'once' ? { minTermMonths: term, noticeMonths: notice } : undefined,
    presetKey: initial?.presetKey ?? preset?.key,
    changes: changes.length ? changes : undefined,
  } : null;
  const status = candidate ? contractStatus(candidate, todayIso().slice(0, 7)) : null;
  const statusText = !status ? null
    : status.phase === 'minTerm' ? (status.earliestEnd === status.minTermEnd
      ? t('exp.status.minTerm', { end: monthLabel(status.minTermEnd!), cancelBy: monthLabel(status.cancelBy!) })
      : t('exp.status.minTermLate', { end: monthLabel(status.minTermEnd!), earliest: monthLabel(status.earliestEnd!) }))
      : status.phase === 'rolling' ? t('exp.status.rolling', { earliest: monthLabel(status.earliestEnd!) })
        : status.phase === 'ended' ? t('exp.status.ended') : null;

  const effect = useMemo(() => {
    if (!input || !candidate) return null;
    const others = input.recurring.filter((r) => r.id !== candidate.id);
    return computeTax({ ...input, recurring: [...others, candidate] }).refund - computeTax({ ...input, recurring: others }).refund;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, label, amount, interval, start, end, category, assignment, share, owner, spread, changes]);

  const save = () => {
    if (!candidate) return;
    upsert({ ...candidate, id: initial?.id ?? newId() });
    router.back();
  };
  const confirmDelete = () =>
    Alert.alert(t('common.confirmDelete'), initial?.label, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => { if (id) del(id); router.back(); } },
    ]);

  return (
    <Screen>
      <Txt variant="title">{initial ? t('exp.fixed.edit') : t('exp.fixed.new')}</Txt>
      <View style={{ gap: space.md }}>
        <Field label={t('exp.label')} value={label} onChangeText={setLabel} />
        {hasPartner ? (
          <Chips options={[{ value: 'self' as const, label: t('items.mine') }, { value: 'partner' as const, label: t('items.partner') }]}
            value={owner} onChange={setOwner} />
        ) : null}
        <MoneyField label={t('exp.amount')} cents={amount} onChange={setAmount} />
        {preset ? <Txt variant="muted">{preset.key === 'rundfunk' ? t('preset.rundfunkHint') : t('exp.presetHint')}</Txt> : null}
        <FieldLabel label={t('exp.interval')} />
        <Chips options={(['monthly', 'quarterly', 'halfyearly', 'yearly', 'once'] as const).map((v) => ({ value: v, label: t(`exp.interval.${v}` as TrKey) }))}
          value={interval} onChange={setInterval} />
        {interval !== 'monthly' && interval !== 'once' ? (
          <ToggleRow label={t('exp.spread')} value={spread} onChange={setSpread} info={t('exp.spreadInfo')} />
        ) : null}
        <DateField label={interval === 'once' ? t('exp.startOnce') : t('exp.start')} value={start} onChange={setStart} />
        {interval !== 'once' ? <DateField label={t('exp.end')} value={end} onChange={setEnd} optional /> : null}
        {interval !== 'once' ? (
          <ToggleRow label={t('exp.contract')} value={hasContract} onChange={setHasContract} info={t('exp.contractInfo')} />
        ) : null}
        {hasContract && interval !== 'once' ? (
          <View style={{ gap: space.sm }}>
            <FieldLabel label={t('exp.term')} />
            <Chips options={[1, 3, 6, 12, 24].map((n) => ({ value: n, label: t('exp.termMonths', { n }) }))} value={term} onChange={setTerm} />
            <FieldLabel label={t('exp.notice')} />
            <Chips options={[0, 1, 2, 3].map((n) => ({ value: n, label: t('exp.termMonths', { n }) }))} value={notice} onChange={setNotice} />
          </View>
        ) : null}
        {statusText ? <Banner tone="info" text={statusText} /> : null}
        {initial && interval !== 'once' ? (
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Txt variant="label">{t('chg.priceTitle')}</Txt>
              <InfoButton title={t('chg.priceTitle')} text={t('chg.priceInfo')} />
            </View>
            {changes.map((ch) => (
              <Row key={ch.from} left={t('chg.row', { from: monthLabel(ch.from), amount: fmt(ch.amountCents) })}
                right={<Pressable onPress={() => setChanges(changes.filter((x) => x.from !== ch.from))} hitSlop={10}
                  accessibilityLabel={t('common.delete')}><Txt color={c.bad}>✕</Txt></Pressable>} />
            ))}
            <Collapsible title={t('chg.add')}>
              <MonthField label={t('chg.from')} value={chFrom} onChange={setChFrom} />
              <MoneyField key={`pc-${changes.length}`} label={t('plan.newAmount')} cents={chAmount} onChange={setChAmount} />
              <Button variant="ghost" title={t('common.add')} disabled={!chAmount || chAmount <= 0}
                onPress={() => { if (chAmount) { setChanges(insertChange(changes, { from: chFrom, amountCents: chAmount })); setChAmount(undefined); } }} />
            </Collapsible>
          </View>
        ) : null}
        <FieldLabel label={t('exp.category')} info={DEDUCTION_RULES[category].hintTr} />
        <Chips options={categoryOptions()} value={category} onChange={pickCategory} />
        <FieldLabel label={t('exp.assignment')} info={t('exp.assignmentInfo')} />
        <Chips options={assignmentOptions()} value={assignment} onChange={setAssignment} />
        {assignment !== 'private' ? <NumberField key={`${category}-share`} label={t('exp.share')} value={share} onChange={setShare} info={t('exp.shareInfo')} suffix="%" decimals={0} /> : null}
        <FieldLabel label={t('exp.paidVia')} />
        <Chips options={[
          { value: 'sparkasse' as const, label: t('exp.via.sparkasse') },
          { value: 'klarna' as const, label: t('exp.via.klarna') },
          { value: 'other' as const, label: t('exp.via.other') }]} value={paidVia} onChange={setPaidVia} />
        <Banner tone="info" text={DEDUCTION_RULES[category].hintTr} />
        {effect !== null ? (
          <Banner tone={effect >= 1 ? 'info' : 'warn'}
            text={effect >= 1 ? t('exp.effect', { amount: fmt(Math.round(effect * 100)) }) : t('exp.noEffect')} />
        ) : null}
        <Button title={t('common.save')} onPress={save} disabled={!valid} />
        <Button variant="ghost" title={t('common.cancel')} onPress={() => router.back()} />
        {initial ? <Button variant="danger" title={t('common.delete')} onPress={confirmDelete} /> : null}
      </View>
    </Screen>
  );
}
