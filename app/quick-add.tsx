import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { newId } from '../src/db/id';
import { DEDUCTION_RULES } from '../src/domain/deductions';
import { isIsoDate, todayIso } from '../src/domain/dates';
import type { Cents } from '../src/domain/money';
import type { ExpenseCategory } from '../src/domain/types';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { Button, Chips, Field, FieldLabel, MoneyField, Screen, Txt } from '../src/ui/kit';
import { categoryOptions } from '../src/ui/options';
import { space } from '../src/ui/theme';

export default function QuickAdd() {
  const add = useTaxInput((s) => s.addTransactions);
  const [amount, setAmount] = useState<Cents | undefined>();
  const [category, setCategory] = useState<ExpenseCategory>('groceries');
  const [source, setSource] = useState<'klarna' | 'manual'>('klarna');
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const valid = amount !== undefined && amount > 0 && isIsoDate(date);

  const save = () => {
    if (!valid || amount === undefined) return;
    const rule = DEDUCTION_RULES[category];
    add([{
      id: newId(), date, amountCents: amount, label: note.trim() || t(`cat.${category}` as never), category, source,
      assignment: rule.defaultAssignment, businessSharePct: rule.sharePctDefault, isKlarnaSettlement: false,
    }]);
    router.back();
  };

  return (
    <Screen>
      <Txt variant="title">{t('exp.quickTitle')}</Txt>
      <View style={{ gap: space.md }}>
        <MoneyField label={t('exp.amount')} cents={amount} onChange={setAmount} autoFocus />
        <FieldLabel label={t('exp.category')} />
        <Chips options={categoryOptions()} value={category} onChange={setCategory} />
        <Chips options={[{ value: 'klarna' as const, label: t('exp.klarnaSource') }, { value: 'manual' as const, label: t('exp.cashSource') }]}
          value={source} onChange={setSource} />
        <Field label={t('exp.date')} value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation"
          hint={isIsoDate(date) ? undefined : t('inc.dateBad')} />
        <Field label={t('exp.note')} value={note} onChangeText={setNote} />
        <Button title={t('exp.quickSave')} onPress={save} disabled={!valid} />
        <Button variant="ghost" title={t('common.cancel')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
