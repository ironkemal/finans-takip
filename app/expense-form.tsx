import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { newId } from '../src/db/id';
import { DEDUCTION_RULES } from '../src/domain/deductions';
import { isIsoDate } from '../src/domain/dates';
import { fmt, type Cents } from '../src/domain/money';
import { computeTax } from '../src/domain/taxEngine';
import type { Assignment, ExpenseCategory, Owner, RecurringExpense } from '../src/domain/types';
import { t } from '../src/i18n';
import { useTaxData, useTaxInput } from '../src/state/useTaxInput';
import { Banner, Button, Chips, DateField, Field, FieldLabel, MoneyField, NumberField, Screen, Txt } from '../src/ui/kit';
import { assignmentOptions, categoryOptions } from '../src/ui/options';
import { space } from '../src/ui/theme';

export default function ExpenseForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { input } = useTaxData();
  const upsert = useTaxInput((s) => s.upsertRecurring);
  const del = useTaxInput((s) => s.deleteRecurring);
  const initial = id ? input?.recurring.find((r) => r.id === id) : undefined;
  const year = input?.profile.taxYear ?? new Date().getFullYear();

  const [label, setLabel] = useState(initial?.label ?? '');
  const [amount, setAmount] = useState<Cents | undefined>(initial?.amountCents);
  const [interval, setInterval] = useState<RecurringExpense['interval']>(initial?.interval ?? 'monthly');
  const [start, setStart] = useState(initial?.startDate ?? `${year}-01-01`);
  const [end, setEnd] = useState(initial?.endDate ?? '');
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? 'other');
  const [assignment, setAssignment] = useState<Assignment>(initial?.assignment ?? 'private');
  const [share, setShare] = useState(initial?.businessSharePct ?? 0);
  const [paidVia, setPaidVia] = useState<RecurringExpense['paidVia']>(initial?.paidVia ?? 'sparkasse');
  const [owner, setOwner] = useState<Owner>(initial?.owner ?? 'self');
  const hasPartner = !!input?.profile.partner;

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
  } : null;

  const effect = useMemo(() => {
    if (!input || !candidate) return null;
    const others = input.recurring.filter((r) => r.id !== candidate.id);
    return computeTax({ ...input, recurring: [...others, candidate] }).refund - computeTax({ ...input, recurring: others }).refund;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, label, amount, interval, start, end, category, assignment, share, owner]);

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
        <FieldLabel label={t('exp.interval')} />
        <Chips options={[
          { value: 'monthly' as const, label: t('exp.interval.monthly') },
          { value: 'quarterly' as const, label: t('exp.interval.quarterly') },
          { value: 'yearly' as const, label: t('exp.interval.yearly') }]} value={interval} onChange={setInterval} />
        <DateField label={t('exp.start')} value={start} onChange={setStart} />
        <DateField label={t('exp.end')} value={end} onChange={setEnd} optional />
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
