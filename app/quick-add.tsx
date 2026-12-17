import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { newId } from '../src/db/id';
import { DEDUCTION_RULES } from '../src/domain/deductions';
import { isIsoDate, todayIso } from '../src/domain/dates';
import { fmt, type Cents } from '../src/domain/money';
import type { ExpenseCategory } from '../src/domain/types';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { Button, Chips, DateField, Field, FieldLabel, MoneyField, Screen, Txt } from '../src/ui/kit';
import { categoryOptions } from '../src/ui/options';
import { space } from '../src/ui/theme';

export default function QuickAdd() {
  const add = useTaxInput((s) => s.addTransactions);
  const update = useTaxInput((s) => s.updateTransaction);
  const del = useTaxInput((s) => s.deleteTransaction);
  const { month, id } = useLocalSearchParams<{ month?: string; id?: string }>();
  const old = useTaxInput((s) => (id ? s.transactions.find((x) => x.id === id) : undefined));
  const today = todayIso();
  const initialDate = month && month !== today.slice(0, 7) ? `${month}-15` : today;
  const [amount, setAmount] = useState<Cents | undefined>(old?.amountCents);
  const [category, setCategory] = useState<ExpenseCategory>(old?.category ?? 'groceries');
  const [source, setSource] = useState<'klarna' | 'manual'>('klarna');
  const [date, setDate] = useState(old?.date ?? initialDate);
  const [note, setNote] = useState(old?.label ?? '');
  const valid = amount !== undefined && (amount > 0 || !!old) && isIsoDate(date);

  const save = () => {
    if (!valid || amount === undefined) return;
    const rule = DEDUCTION_RULES[category];
    if (old) {
      const reassign = category !== old.category ? { assignment: rule.defaultAssignment, businessSharePct: rule.sharePctDefault } : {};
      update({ ...old, ...reassign, date, amountCents: amount, label: note.trim() || old.label, category, edited: true });
      router.back();
      return;
    }
    add([{
      id: newId(), date, amountCents: amount, label: note.trim() || t(`cat.${category}` as never), category, source,
      assignment: rule.defaultAssignment, businessSharePct: rule.sharePctDefault, isKlarnaSettlement: false,
    }]);
    router.back();
  };

  return (
    <Screen>
      <Txt variant="title">{old ? t('exp.editTitle') : t('exp.quickTitle')}</Txt>
      <View style={{ gap: space.md }}>
        {old && old.amountCents < 0 ? <Txt variant="h2">{fmt(old.amountCents)}</Txt>
          : <MoneyField label={t('exp.amount')} cents={amount} onChange={setAmount} autoFocus={!old} />}
        <FieldLabel label={t('exp.category')} />
        <Chips options={categoryOptions()} value={category} onChange={setCategory} />
        {old ? null : <Chips options={[{ value: 'klarna' as const, label: t('exp.klarnaSource') }, { value: 'manual' as const, label: t('exp.cashSource') }]}
          value={source} onChange={setSource} />}
        <DateField label={t('exp.date')} value={date} onChange={setDate} />
        <Field label={t('exp.note')} value={note} onChangeText={setNote} />
        <Button title={old ? t('common.save') : t('exp.quickSave')} onPress={save} disabled={!valid} />
        {old ? <Button variant="danger" title={t('common.delete')} onPress={() =>
          Alert.alert(t('common.confirmDelete'), `${old.label} · ${fmt(old.amountCents)}`, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('common.delete'), style: 'destructive', onPress: () => { del(old.id); router.back(); } },
          ])} /> : null}
        <Button variant="ghost" title={t('common.cancel')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
